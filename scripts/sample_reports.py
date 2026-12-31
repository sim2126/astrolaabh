"""Regenerate the bundled synthetic reports with a configured Anthropic key."""

import json
from pathlib import Path

from dotenv import load_dotenv

from api.demo import examples
from api.evaluate import evaluate
from api.providers import enabled

if __name__ == "__main__":
    load_dotenv(encoding="utf-8-sig")
    if not enabled():
        raise SystemExit("Configure the server key first.")
    results = {}
    for case in examples():
        if case["status"] != "ready":
            continue
        report = evaluate(case)
        results[case["id"]] = {
            "turns": case["turns"],
            "kind": case["kind"],
            "channel": case["channel"],
            "partial": case["partial"],
            "report": report,
        }
        print(case["id"], report["engine"], report["score"], len(report["findings"]), flush=True)
    Path("api/sample_reports.json").write_text(
        json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n"
    )
