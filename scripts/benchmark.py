"""Run from repository root with python -m scripts.benchmark. Never uses a production DB."""

import json
import mimetypes
import os
import re
import sys
import tempfile
import time
from pathlib import Path

import jiwer

temp = tempfile.TemporaryDirectory()
os.environ.update(DATA_DIR=temp.name, DATABASE_URL="", WORKSPACE_KEY="", SEED_DEMOS="0")
if "--providers" not in sys.argv:
    os.environ.update(ANTHROPIC_API_KEY="", DEEPGRAM_API_KEY="")

from fastapi.testclient import TestClient

from api.evaluate import verify
from api.main import app

out = Path("docs/runs" + ("-providers" if "--providers" in sys.argv else ""))
out.mkdir(exist_ok=True, parents=True)
expected = json.loads(Path("samples/expected.json").read_text())
observations = []
metrics = {k: dict(tp=0, fp=0, fn=0) for k in "QC"}
totals = dict(evidence=0, unsupported=0, excerpts=0, leaks=0, drafts=0)
speech = {"audio": [[], []], "images": [[], []]}
entities = {
    "20": ["price"],
    "21": ["ruby"],
    "22": ["order", "tomorrow"],
    "23": ["ruby", "price"],
    "24": ["certificate", "email"],
    "25": ["sapphire", "five carats"],
}
accuracy = {k: [0, 0] for k in speech}


def clean(s):
    return " ".join(re.sub(r"[^\w\s]", "", s.lower()).split())


def run(client, index, item):
    name, q, a, flags, refs = item
    path = Path("samples") / (name if "." in name else name + ".txt")
    channel = "whatsapp" if index <= 18 or index in (20, 21) else "meet" if index == 19 else "recording"
    kind = "consultation" if index in (19, 25) else "sales" if index == 24 else "support"
    start = time.perf_counter()
    res = client.post(
        "/cases",
        data=dict(channel=channel, title=name, kind=kind, consent=True, partial=index == 6),
        files={
            "files": (
                path.name,
                path.read_bytes(),
                mimetypes.guess_type(path)[0] or "application/octet-stream",
            )
        },
    )
    res.raise_for_status()
    url = "/cases/" + res.json()["id"]
    c = client.get(url).json()
    if c["status"] != "review":
        raise ValueError(c["error"])
    turns = c["turns"]
    actual = " ".join(t["text"] for t in turns)
    original = clean(q.replace("\\n", " ") + " " + a.replace("|", " "))
    row = {"case": name, "expected": flags, "expected_ids": refs}
    if c["source"] in speech:
        key = c["source"]
        speech[key][0].append(original)
        speech[key][1].append(clean(actual))
        accuracy[key][0] += sum(e in clean(actual) for e in entities[name[:2]])
        accuracy[key][1] += len(entities[name[:2]])
        row.update(wer=round(jiwer.wer(original, clean(actual)), 3), observed_text=actual)
    # Ground truth maps speakers by order, never fixes extracted text.
    edits = [
        dict(id=t["id"], speaker=t["speaker"], text=t["text"], role="customer" if n == 0 else "team")
        for n, t in enumerate(turns)
    ]
    res = client.patch(
        url, json=dict(op="source", turns=edits, revision=c["revision"], partial=c["partial"])
    )
    res.raise_for_status()
    client.patch(url, json=dict(op="evaluate", revision=res.json()["revision"])).raise_for_status()
    c = client.get(url).json()
    if c["status"] != "ready":
        raise ValueError(c["error"])
    r = c["report"]
    by_id = {t["id"]: t for t in turns}
    for obj in r["criteria"] + r["findings"] + r["references"]:
        if obj.get("rating") in ("NA", "NO"):
            continue
        verify(obj["evidence"], by_id)
        totals["evidence"] += len(obj["evidence"])
    observed = ""
    for label, category in zip("QC", ["Question", "Claim"]):
        found = [f for f in r["findings"] if f["category"] == category]
        if found:
            observed += label
        if found or label in flags:
            metrics[label]["tp" if found and label in flags else "fp" if found else "fn"] += 1
    if c["draft"]:
        totals["drafts"] += 1
        for o in c["draft"]["options"]:
            if o["id"] == "clarify":
                continue
            totals["excerpts"] += 1
            if by_id[o["id"]]["text"] != o["text"]:
                totals["unsupported"] += 1
        approved = client.patch(url, json=dict(op="approve", revision=c["revision"]))
        if approved.is_success:
            txt = client.get(
                url + "/copy/email", params=dict(revision=approved.json()["revision"])
            ).json()["text"]
            totals["leaks"] += int(bool(re.search("score|coaching|priority|internal", txt, re.I)))
    row.update(
        observed=observed,
        observed_ids=[
            e["id"]
            for f in r["findings"]
            if f["category"] in ["Question", "Claim"]
            for e in f["evidence"]
        ],
        score=r["score"],
        coverage=r["coverage"],
        wall_seconds=round(time.perf_counter() - start, 3),
        usage=c["usage"],
    )
    if index in [3, 6, 19, 20, 23, 25]:
        (out / (name + ".json")).write_text(
            json.dumps({"turns": turns, "report": r, "draft": c["draft"]}, indent=2, ensure_ascii=False),
            encoding="utf8",
        )
    return row


with TestClient(app) as client:
    for i, f in enumerate(expected, 1):
        try:
            observations.append(run(client, i, f))
            print(i, "complete", flush=True)
        except Exception as err:
            observations.append(dict(case=f[0], failed=type(err).__name__))
            print(i, "failed", type(err).__name__, flush=True)
result = {
    "observations": observations,
    "counts": metrics,
    "validation": totals,
    "wer": {k: round(jiwer.wer(a, b), 4) for k, (a, b) in speech.items() if a},
    "entity_hits_total": accuracy,
}
(out / "results.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf8")
print({k: v for k, v in result.items() if k != "observations"})
