"""Fresh synthetic smoke cases for this demo deployment. Does not delete pre-existing cases."""

import argparse
import json
from pathlib import Path
from time import monotonic, sleep
from uuid import uuid4

import httpx

api = "https://api-production-8849c506.up.railway.app"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument(
    "--claude", action="store_true", help="Test paid Claude inference on synthetic data."
)
options = parser.parse_args()
client = httpx.Client(base_url=api, headers={"X-Demo": uuid4().hex}, timeout=90)
idx = client.get("/cases").raise_for_status().json()
assert not idx["private"] and not idx["locked"]
if idx["claude"] != options.claude or idx["deepgram"]:
    raise RuntimeError("Check provider configuration and the --claude switch first.")


def submit(name, channel, body, mime):
    started = monotonic()
    args = dict(
        data=dict(
            channel=channel,
            title="New synthetic smoke case " + uuid4().hex[:8],
            kind="support",
            consent=True,
        ),
        files={"files": (name, body, mime)},
    )
    first = client.post("/cases", **args).raise_for_status().json()
    if first.get("duplicate"):
        raise RuntimeError("Existing input left untouched")
    path = "/cases/" + first["id"]

    def get():
        return client.get(path).raise_for_status().json()

    def wait():
        while monotonic() - started < 270:
            result = get()
            if result["status"] != "processing":
                return result
            sleep(1)
        raise TimeoutError()

    try:
        c = wait()
        assert c["status"] == "review", c["error"]
        duplicate = client.post("/cases", **args).raise_for_status().json()
        assert duplicate["duplicate"] and duplicate["id"] == c["id"]
        edits = [
            dict(id=t["id"], role="customer" if i == 0 else "team", text=t["text"], speaker=t["speaker"])
            for i, t in enumerate(c["turns"])
        ]
        c = (
            client.patch(
                path, json=dict(op="source", revision=c["revision"], turns=edits, partial=c["partial"])
            )
            .raise_for_status()
            .json()
        )
        client.patch(path, json=dict(op="evaluate", revision=c["revision"])).raise_for_status()
        c = wait()
        assert c["status"] == "ready" and not c["sample"], c["error"]
        if options.claude:
            assert c["usage"]["input_tokens"] and c["usage"]["output_tokens"]
            assert c["report"]["engine"].startswith("claude-")
            print(c["report"]["engine"], c["usage"]["output_tokens"], "output tokens", flush=True)
        output = dict(
            file=name,
            seconds=round(monotonic() - started, 2),
            duplicate_opened=True,
            partial=c["partial"],
            turns=c["turns"],
            usage=c["usage"],
            report=c["report"],
            draft=c["draft"],
        )
        if channel == "recording":
            assert client.get(path + "/media/audio").raise_for_status().content
            assert c["draft"] and all("start" in t for t in c["turns"])
        elif not options.claude:
            assert any(f["category"] == "Question" for f in c["report"]["findings"])
        print(name, len(edits), output["seconds"], "seconds", flush=True)
        return output
    finally:
        if get()["status"] != "processing":
            client.delete(path).raise_for_status()


results = [
    submit(
        "fresh.txt",
        "whatsapp",
        "[30/12/26, 11:33] A: क्या इस ऑर्डर का ट्रैकिंग नंबर मिलेगा?\n[30/12/26, 11:34] B: Let me check and confirm.".encode(),
        "text/plain",
    ),
]
if options.claude:
    results.append(submit("chat.png", "whatsapp", Path("samples/20-chat.png").read_bytes(), "image/png"))
    results.append(
        submit("support.wav", "recording", Path("samples/22-support.wav").read_bytes(), "audio/wav")
    )
else:
    results.append(submit("fresh.wav", "recording", Path(".local/new.wav").read_bytes(), "audio/wav"))
client.close()
Path("docs/runs/claude.json" if options.claude else "docs/runs/production.json").write_text(
    json.dumps(results, ensure_ascii=False, indent=2), encoding="utf8"
)
