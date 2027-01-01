"""Manager triage and customer recall on confirmed, synthetic turns."""

import pytest

from api import demo, ingest
from api.evaluate import Issue, draft_for, evaluate, finalize, local, render


def conversation(*lines, channel="whatsapp", partial=False, kind=None):
    turns = []
    for role, body in lines:
        turn = ingest.turn(role, body)
        turn["role"] = role
        turns.append(turn)
    return dict(
        channel=channel,
        partial=partial,
        turns=ingest.normalize(turns),
        version=1,
        kind=kind or ("sales" if channel == "whatsapp" else "consultation"),
    )


def criterion(report, key):
    return next(c for c in report["criteria"] if c["key"] == key)


@pytest.mark.parametrize("partial", [False, True])
def test_split_request_with_one_reply(partial):
    c = conversation(("customer", "Price and certification?"), ("team", "₹8,500."), partial=partial)
    a = local(c["turns"], partial, c["kind"])
    # Simulate a model that acknowledges the omission but penalises a crop or overcredits a full reply.
    for score in a.criteria:
        if score.key in ("needs", "next", "answers"):
            score.rating = "2" if partial else "4"
            score.ids = ["t2"]
    a.findings = [
        Issue(
            category="Question",
            severity="high",
            title="Certificate missing",
            reason="No answer",
            action="Follow up",
            ids=["t1"],
        )
    ]
    report = finalize(a, c)
    (question,) = [f for f in report["findings"] if f["category"] == "Question"]
    assert [e["quote"] for e in question["evidence"]] == [t["text"] for t in c["turns"]]
    if partial:
        assert question["severity"] == "normal" and "not visible" in question["title"]
        assert "rest of the chat" in question["action"]
        assert all(criterion(report, k)["rating"] == "NO" for k in ("needs", "answers", "next"))
        assert report["score"] is None
    else:
        assert "unanswered" in question["title"]
        assert "follow up" in question["action"]
        assert criterion(report, "answers")["rating"] == "2"


def test_separate_bubbles_and_certification_answer():
    parts = [
        ("customer", "How much does it cost?"),
        ("customer", "Is there a lab report?"),
        ("team", "The price is Rs. 9500."),
    ]
    report = evaluate(conversation(*parts))
    (finding,) = [f for f in report["findings"] if f["category"] == "Question"]
    assert [e["id"] for e in finding["evidence"]] == ["t1", "t2", "t3"]
    for other in [
        [*parts, ("team", "Yes, we include a certificate.")],
        [*parts[:2], ("team", "The price is ₹9500 and a lab report is included.")],
        [("customer", "What is the price of a certified ruby?"), ("team", "₹9500.")],
        [("customer", "Price and certification?"), ("unknown", "₹9500.")],
    ]:
        assert not any("Certification" in f["title"] for f in evaluate(conversation(*other))["findings"])


def test_partial_keeps_real_critical_evidence():
    c = conversation(("customer", "What is the price?"), ("team", "I guarantee success."), partial=True)
    report = evaluate(c)
    assert any(f["category"] == "Claim" and f["severity"] == "critical" for f in report["findings"])


@pytest.mark.parametrize("channel", ["recording", "meet"])
def test_missing_gemstone_weight_is_distinct_from_size_and_callback(channel):
    c = conversation(
        ("customer", "I want a green stone."),
        ("team", "I recommend an emerald because you like green."),
        ("customer", "Should I order now?"),
        ("team", "Please wait for size 7 confirmation. I will call tomorrow."),
        channel=channel,
    )
    report = evaluate(c)
    (flag,) = [f for f in report["findings"] if "weight" in f["title"]]
    assert flag["category"] == "Follow-up" and flag["evidence"][0]["id"] == "t2"
    assert not any(f["category"] == "Question" for f in report["findings"])
    for medium in ("whatsapp", "email"):
        body = render(draft_for(report), medium)
        assert "emerald because" in body and "I will call tomorrow" in body
        assert "gemstone weight is unconfirmed" in body
        assert all(term not in body.lower() for term in ("carat", "ratti", "score", "coach", "severity"))


@pytest.mark.parametrize("weight", ["Five carats.", "4.5 ct.", "3-ratti.", "3 कैरेट।", "2 grams."])
def test_clear_weight_in_later_advisor_turn(weight):
    c = conversation(
        ("customer", "Which stone?"),
        ("team", "I suggest a sapphire."),
        ("team", weight),
        channel="recording",
    )
    report = evaluate(c)
    assert not report.get("confirm_weight")
    assert weight in render(draft_for(report), "email")


def test_no_weight_requests_for_unrelated_cases():
    for line, kind in [
        ("I do not recommend an emerald.", "consultation"),
        ("Please try calling the ruby support team.", "support"),
        ("I suggest chanting in the morning.", "consultation"),
        ("Your emerald is ready for collection.", "consultation"),
    ]:
        c = conversation(("customer", "What next?"), ("team", line), channel="meet", kind=kind)
        assert not evaluate(c).get("confirm_weight")


def test_bundled_drafts_include_unconfirmed_weight():
    for c in demo.examples():
        if c["kind"] == "consultation":
            assert "gemstone weight is unconfirmed" in render(c["draft"], "whatsapp")
            del c["report"]["confirm_weight"]
            c["draft"] = draft_for(c["report"])
            c["revision"] = 2
            assert not demo.attach_report(c)
            c["revision"] = 1
            assert demo.attach_report(c)
            assert "gemstone weight is unconfirmed" in render(c["draft"], "email")
