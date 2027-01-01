import json
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import store
from .evaluate import draft_for, evaluate
from .ingest import normalize, stamp, turn

# Manually aligned to the bundled, synthetic speech fixture. Never applied to uploads.
EXAMPLES = [
    (
        "Blue sapphire consultation",
        "recording",
        "consultation",
        [
            "Namaste. I want a blue sapphire. Kitne carat?",
            "I suggest a blue sapphire because you prefer blue.",
            "[unclear] carats.",
            "Please confirm the size before ordering.",
        ],
        "Anika Rao",
    ),
    (
        "Ruby authenticity check",
        "whatsapp",
        "sales",
        [
            "Is this ruby certified?",
            "Yes, the stone guarantees success in business.",
            "Can you share the actual certificate?",
        ],
        "Rohan Shah",
    ),
    (
        "Delivery to Jaipur",
        "whatsapp",
        "support",
        [
            "I need my order before Friday. Can you confirm delivery to Jaipur?",
            "I will check and confirm.",
        ],
        "Meera Joshi",
    ),
    (
        "Wedding ring sizing",
        "meet",
        "consultation",
        [
            "I prefer a green stone for my ring. Could you suggest one?",
            "I suggest an emerald because you prefer green.",
            "Please send your ring size tomorrow.",
        ],
        "Anika Rao",
    ),
    ("Return window", "whatsapp", "support", ["I ordered the wrong size. Can I exchange it?"], ""),
    (
        "Pearl care instructions",
        "whatsapp",
        "support",
        ["How should I store my pearl?", "Store it in a separate pouch. Please call if you need help."],
        "Meera Joshi",
    ),
]


REPORTS_FILE = Path(__file__).with_name("sample_reports.json")
REPORTS = json.loads(REPORTS_FILE.read_text(encoding="utf8")) if REPORTS_FILE.exists() else {}


def attach_report(c):
    """Only pristine bundled cases can reuse an assessment of the exact same input."""
    if not c["sample"] or c["revision"] != 1 or c["status"] != "ready":
        return False
    bundled = REPORTS.get(c["id"])
    if not bundled or any(c[key] != bundled[key] for key in ("turns", "kind", "channel", "partial")):
        return False
    if c["report"] == bundled["report"] or (c["draft"] and c["draft"]["state"] != "unreviewed"):
        return False
    c["report"] = deepcopy(bundled["report"])
    if c["channel"] != "whatsapp":
        c["draft"] = draft_for(c["report"])
    return True


def examples():
    for i, (title, channel, kind, lines, member) in enumerate(EXAMPLES):
        c = store.new_case(title, channel, kind, "audio" if i == 0 else "text", i == 4)
        c.update(id="sample-" + str(i), sample=True, member=member, status="ready", history=[])
        rows = []
        for j, line in enumerate(lines):
            who = "customer" if j == 0 or (i == 1 and j == 2) else "team"
            start = [0, 6.094, 10.048, 12.047][j]
            t = turn(
                "Customer" if who == "customer" else "Advisor",
                line,
                stamp(start) if channel != "whatsapp" else f"10:{20 + j * 2:02}",
            )
            t["role"] = who
            if i == 0:
                t["start"] = start
            rows.append(t)
        c["turns"] = normalize(rows)
        if i == 4:
            c.update(
                status="review",
                warnings=["Only an excerpt is available. Check for earlier or later messages."],
            )
        elif not attach_report(c):
            c["report"] = evaluate(c, preview=True)
            if channel != "whatsapp":
                c["draft"] = draft_for(c["report"])
        if i == 2:
            c.update(action="waiting", owner="Meera", note="Check the courier cut-off.")
        if i == 5:
            c.update(action="resolved")
        store.event(c, "Synthetic example · hand-aligned source")
        c["created"] = c["updated"] = c["history"][0]["at"] = (
            datetime.now(timezone.utc) - timedelta(minutes=[12, 24, 48, 79, 114, 215][i])
        ).isoformat()
        yield c
