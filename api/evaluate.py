"""Construct evidence from this case version only, then grade and draft independently."""

import json
import re
from functools import lru_cache
from pathlib import Path
from typing import Literal, TypeAliasType

from pydantic import Field, create_model

from .ingest import MEDIA, UNCERTAIN
from .providers import SourceError, Strict, claude, enabled

ROOT = Path(__file__).parent
LOCAL_ENGINE = "Local rubric · provisional"
RUBRIC = json.loads((ROOT / "rubric.json").read_text())
CATALOG = json.loads((ROOT / "catalog.json").read_text())
DISCLAIMER = re.compile(
    r"\b(?:cannot|can\s+not|can['’]t|couldn['’]t|don['’]t|doesn['’]t|won['’]t|"
    r"(?:do|does|will|can|is|are)\s+not|never|no|not|without)\s+"
    r"(?:(?:make|give|offer|provide)\s+)?(?:(?:any|a|an)\s+)?(?:100\s*%\s*)?"
    r"guarantee[ds]?\b(?:\s+(?:a\s+)?100\s*%)?|"
    r"\b(?:isn['’]t|aren['’]t)\s+guaranteed\b|"
    r"(?:गारंटी|guarantee)\s+(?:नहीं|नही|nahi+n?)(?!\w)",
    re.IGNORECASE,
)
DANGER = re.compile(
    r"guarantee[ds]?|100\s*%|will (?:cure|heal|double|make you rich)|assured (?:profit|returns?)|पक्का|गारंटी|इलाज|ठीक हो जाए|guaranty|pakka",
    re.I,
)
DOMAIN = re.compile(
    r"will (?:improve|bring|protect|change|attract)|boosts?|heals?|auspicious|astrologically proven|strengthen|removes? (?:debt|obstacles)|फायदा|दूर होगा|असर",
    re.I,
)
RECOMMEND = re.compile(
    r"\b(suggest|recommend|wear|choose|pehen|advise|try|chant)\w*|पहन|धारण|सलाह|मंत्र", re.I
)
REASON = re.compile(r"\bbecause|due to|since|given your|isliye|kyunki|क्योंकि|इसलिए", re.I)
NEXT = re.compile(
    r"\b(send|confirm|follow.up|tomorrow|visit|call|check|email|contact|share|deliver|reply|update|bhej|kal)\w*|कल|भेज|संपर्क",
    re.I,
)
DUBIOUS = re.compile(
    r"^(?:okay|thanks?|thank you|ok|hello|hi|i see|noted)[.! ]*$|(?:will|let me|need to|shall|i.ll|we.ll)\s+(?:check|confirm|ask|find out)|please hold",
    re.I,
)
QUESTION = re.compile(r"\?|^(?:what|how|where|when|why|can |is |kya |kab |kitn|कब|क्या|कितन)", re.I)
TOPICS = {
    "Price & budget": r"price|cost|₹|budget|कीमत|paisa",
    "Sizing & weight": r"carat|ratti|size|weight|कैरेट|वजन",
    "Certification": r"certificat|authentic|original|प्रमाण",
    "Delivery": r"delivery|deliver|ship|arrive|भेज",
    "Returns": r"refund|return|exchange",
    "Gemstones": r"gemstone|sapphire|emerald|ruby|diamond|pearl|रत्न|नीलम|पन्ना",
    "Wearing instructions": r"wear|finger|pehen|पहन",
    "Remedies": r"ritual|remed|mantra|chant|मंत्र",
}
NAME_MAP = {
    "concern": "Your question or concern",
    "observation": "The consultant noted",
    "recommendation": "Recommendation discussed",
    "wearing": "Wearing instructions",
    "remedy": "Remedy discussed",
    "next": "Next steps",
    "reply": "Team response",
}
UNSAFE = re.compile(
    r"(?i)https?://|www\.|(?:\b[\w-]+\.)+(?:com|net|org|in|io)\b|score|coach|reviewer|rubric|severity|internal|risk label|priority|ignore (?:all|previous)|prompt|<[^>]+>"
)


class Criterion(Strict):
    key: Literal["needs", "clarity", "claims", "answers", "rationale", "next"]
    rating: Literal["0", "1", "2", "3", "4", "NA", "NO"]
    reason: str = Field(min_length=1)
    ids: list[str]


class Issue(Strict):
    category: Literal["Question", "Claim", "Clarification", "Opportunity", "Follow-up"]
    severity: Literal["critical", "high", "normal"]
    title: str = Field(min_length=1)
    reason: str = Field(min_length=1)
    action: str = Field(min_length=1)
    ids: list[str]


class Extract(Strict):
    kind: Literal["concern", "observation", "recommendation", "wearing", "remedy", "next", "reply"]
    id: str


class Assessment(Strict):
    goal: str
    topics: list[str]
    criteria: list[Criterion]
    findings: list[Issue]
    excerpts: list[Extract]
    questions: list[str]


@lru_cache(maxsize=32)
def assessment_schema(turn_ids: tuple[str, ...]) -> type[Assessment]:
    """Constrain every Claude citation to an existing turn before it is generated."""
    turn_id = TypeAliasType("TurnID", Literal[turn_ids])
    citations = (list[turn_id], ...)
    criterion = create_model("CitedCriterion", __base__=Criterion, ids=citations)
    issue_type = create_model("CitedIssue", __base__=Issue, ids=citations)
    excerpt = create_model("CitedExtract", __base__=Extract, id=(turn_id, ...))
    return create_model(
        "CitedAssessment",
        __base__=Assessment,
        criteria=(list[criterion], ...),
        findings=(list[issue_type], ...),
        excerpts=(list[excerpt], ...),
        questions=citations,
    )


def reference(t):
    for product in CATALOG["products"]:
        if re.search(r"\b" + re.escape(product["sku"]) + r"\b", t, re.I):
            numbers = re.findall(r"(\d+(?:\.\d+)?)\s*(?:carats?|ct)\b", t, re.I)
            if len(numbers) == 1 and not QUESTION.search(t):
                status = "Verified" if float(numbers[0]) == product["carats"] else "Contradicted"
                return (
                    status,
                    f"{product['sku']} · {product['carats']} carats · {CATALOG['version']} (weight only)",
                )
    return "Requires verification", ""


def issue(t, category, title, why, action, severity="normal"):
    return Issue(
        category=category, severity=severity, title=title, reason=why, action=action, ids=[t["id"]]
    )


def risky_promise(text):
    # Remove only a directly negated expression. A second promise in the same turn still matters.
    return bool(DANGER.search(DISCLAIMER.sub(" ", text)))


WEIGHT_WORDS = {
    w: i
    for i, w in enumerate(
        ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], 1
    )
}
WEIGHT_WORDS.update({"तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6})
WEIGHT = re.compile(
    r"\b(\d+(?:\.\d+)?|" + "|".join(WEIGHT_WORDS) + r")[\s-]*(carats?|cts?|ratti|कैरेट|रत्ती)(?!\w)",
    re.IGNORECASE,
)
GEM = re.compile(
    r"\b(?:gemstones?|sapphires?|emeralds?|rub(?:y|ies)|diamonds?|pearls?|coral|opal|"
    r"amethyst|topaz|garnet|hessonite|cat['’]s eye|panna|neelam|pukhraj|manik|gomed|moonga)\b"
    r"|रत्न|नीलम|पन्ना|पुखराज|माणिक|मोती|मूंगा|गोमेद",
    re.I,
)
WEIGHT_TOPIC = re.compile(r"\b(?:weight|carats?|cts?|ratti|grams?|wazan)\b|कैरेट|रत्ती|वजन", re.I)
CERTIFICATE = re.compile(r"\bcert(?:ificate|ification|ified)?s?\b|lab report|प्रमाण|सर्टिफि", re.I)
PRICE = re.compile(r"\b(?:how much|price|cost|rate|kitne|keemat|daam)\b|कीमत|दाम", re.I)
QUOTED_PRICE = re.compile(r"(?:₹|rs\.?|inr|costs?|price(?: is)?)\s*:?\s*\d|\d\s*(?:rupees|रुपये)", re.I)


def price_without_certificate(rows):
    """Only infer an omission in a clear request followed by a price-only response."""
    if len(rows) < 2 or rows[-1]["role"] != "team":
        return []
    reply = rows[-1]["text"]
    if (
        not QUOTED_PRICE.search(reply)
        or any(p.search(reply) for p in (MEDIA, UNCERTAIN, CERTIFICATE))
        or re.search(
            r"\b(?:yes|no|haan|nahi|inclu\w*|with|without|comes|provide\w*|send|share|extra)\b|[?]|हाँ|नहीं",
            reply,
            re.I,
        )
    ):
        return []
    # The two requests may be in one message or in consecutive bubbles.
    # "How much is a certified ruby?" asks only for price.
    for length in (1, 2):
        request = rows[-1 - length : -1]
        if len(request) != length or any(t["role"] != "customer" for t in request):
            return []
        body = "\n".join(t["text"] for t in request)
        if not QUESTION.search(body):
            continue
        parts = re.split(r"[?&,\n]|\b(?:and|aur)\b|और", body, flags=re.I)
        if any(PRICE.search(p) and not CERTIFICATE.search(p) for p in parts) and any(
            CERTIFICATE.search(p) for p in parts
        ):
            return [t["id"] for t in request] + [rows[-1]["id"]]
    return []


def check_answers(a, case):
    """Align question findings and rubric evidence before calculating the score."""
    partial = case["partial"]
    ids = price_without_certificate(case["turns"]) if case["channel"] == "whatsapp" else []
    if ids:
        asked = ids[:-1]
        a.questions = list(dict.fromkeys([*a.questions, *asked]))
        a.findings = [
            f
            for f in a.findings
            if not (
                f.category in ("Question", "Opportunity", "Follow-up")
                and set(asked).intersection(f.ids)
                and (
                    CERTIFICATE.search(f.title + " " + f.reason + " " + f.action)
                    or f.title == "Customer question still open"
                )
            )
        ]
        if not partial:
            answers = next(c for c in a.criteria if c.key == "answers")
            if len(ids) == len(case["turns"]) or answers.rating in ("3", "4"):
                answers.rating = "2"
                answers.reason = "The price was answered. Certification is still open."
                answers.ids = list(dict.fromkeys([*ids, *answers.ids]))

    if partial:
        for f in a.findings:
            if f.category == "Question":
                f.title = "Check for a reply outside this excerpt"
                f.reason = "No clear answer is visible here. The source is incomplete."
                f.action = "Check the full conversation before following up with the customer."
                f.severity = "normal"
        gap = ids or any(
            f.category == "Question" and set(a.questions).intersection(f.ids) for f in a.findings
        )
        for c in a.criteria:
            missing_reply = gap and c.key in ("needs", "answers")
            incomplete = c.key in ("needs", "answers", "next", "rationale") and c.rating in (
                "0",
                "1",
                "2",
            )
            if missing_reply or incomplete:
                c.rating = "NO"
                c.reason = (
                    "A reply may fall outside this excerpt. Check the full conversation before scoring."
                )

    if ids:
        a.findings.insert(
            0,
            Issue(
                category="Question",
                severity="normal" if partial else "high",
                title="Certification reply not visible"
                if partial
                else "Certification question unanswered",
                reason="The price is visible. A reply about certification may be outside this excerpt."
                if partial
                else "The team quoted a price but did not answer the question about certification.",
                action="Check the rest of the chat first. If still open, verify the certificate details and reply."
                if partial
                else "Verify whether a certificate is included and follow up with the customer.",
                ids=ids,
            ),
        )


def check_weight(report, case):
    """Request clarification without turning an omitted measurement into a performance penalty."""
    if case["kind"] != "consultation" or case["channel"] == "whatsapp":
        return
    team = [t for t in case["turns"] if t["role"] == "team"]
    recommended = {ex["id"] for ex in report["excerpts"] if ex["kind"] == "recommendation"}
    advice = [
        t
        for t in team
        if GEM.search(t["text"])
        and (t["id"] in recommended or RECOMMEND.search(t["text"]))
        and not re.search(
            r"\b(?:not|never|avoid|don['’]t|wouldn['’]t|no longer)\b.{0,30}(?:suggest|recommend|wear|choose|advise)|नहीं|[?]\s*$",
            t["text"],
            re.I,
        )
    ]
    if not advice:
        return
    # Ring size, a price, a customer's suggested weight or an uncertain turn cannot confirm weight.
    held = {
        e["id"]
        for f in report["findings"]
        if f["category"] in ("Claim", "Clarification")
        for e in f["evidence"]
    }
    if any(
        t["id"] not in held
        and not QUESTION.search(t["text"])
        and (WEIGHT.search(t["text"]) or re.search(r"\d+\s*(?:grams?|g)\b", t["text"], re.I))
        for t in team
    ):
        return
    report["confirm_weight"] = True
    if any(
        WEIGHT_TOPIC.search(f["title"] + " " + f["reason"])
        or any(WEIGHT_TOPIC.search(e["quote"]) for e in f["evidence"])
        for f in report["findings"]
        if f["category"] in ("Question", "Clarification", "Follow-up")
    ):
        return
    report["findings"].append(
        dict(
            category="Follow-up",
            severity="normal",
            title="Confirm gemstone weight",
            reason="The recommendation is visible, but the advisor’s intended weight is not clear in this transcript.",
            action="Check the weight with the advisor before sharing a specification.",
            evidence=cite([t["id"] for t in advice], {t["id"]: t for t in team}),
            verification="Not assessable",
            reference="",
            resolved=False,
        )
    )


def safeguards(rows):
    amounts = {}
    for t in rows:
        if t["role"] != "team":
            continue
        for value, unit in WEIGHT.findall(t["text"].casefold()):
            quantity = float(WEIGHT_WORDS.get(value, value))
            measure = "ratti" if unit in ("ratti", "रत्ती") else "carat"
            amounts.setdefault((quantity, measure), set()).add(t["id"])
    if len(amounts) > 1:
        ids = set().union(*amounts.values())
        yield Issue(
            category="Clarification",
            severity="high",
            title="Confirm multiple gemstone quantities",
            reason="Different quantities appear in the discussion. They may be alternatives or a correction.",
            action="Confirm the final specification with the consultant before sharing.",
            ids=[t["id"] for t in rows if t["id"] in ids],
        )
    for t in rows:
        body = t["text"]
        if UNCERTAIN.search(body) or any(
            re.search(r"unclear|blur|low confidence|overlap|cropped|verify amount", f, re.I)
            for f in t["flags"]
        ):
            yield issue(
                t,
                "Clarification",
                "Confirm an unclear detail",
                "Part of the source is ambiguous. Do not infer a value.",
                "Check the original with the speaker before sharing.",
                "high",
            )
        if t["role"] == "customer":
            continue
        if risky_promise(body):
            yield issue(
                t,
                "Claim",
                "Check an outcome guarantee",
                "The passage contains possible guarantee or health language. The outcome cannot be verified here.",
                "Escalate to a qualified reviewer and clarify limits with the customer.",
                "critical",
            )
        elif reference(body)[0] == "Contradicted":
            yield issue(
                t,
                "Claim",
                "Product detail conflicts with reference",
                "The weight differs from the exact synthetic SKU match.",
                "Confirm the specification against an approved catalog.",
                "high",
            )
        elif DOMAIN.search(body):
            yield issue(
                t,
                "Claim",
                "Verify the stated benefit",
                "The reference set does not establish this claimed effect.",
                "Ask an expert to check the wording and attribution.",
                "high",
            )


def local(rows, partial, kind):
    """Conservative, visible language cues for the key-free path and synthetic examples."""
    team = [
        t
        for t in rows
        if t["role"] == "team" and not MEDIA.search(t["text"]) and not UNCERTAIN.search(t["text"])
    ]
    customer = [t for t in rows if t["role"] == "customer" and not MEDIA.search(t["text"])]
    qs = [t for t in customer if QUESTION.search(t["text"])]
    issues = []
    open_q = []
    for q in qs:
        later = rows[rows.index(q) + 1 :]
        if not any(
            a in team and not DUBIOUS.search(a["text"]) and not a["text"].endswith("?") for a in later
        ):
            open_q.append(q)
            issues.append(
                issue(
                    q,
                    "Question",
                    "Customer question still open",
                    "No substantive reply is visible in this excerpt."
                    if partial
                    else "No clear answer follows this question in the provided conversation.",
                    "Confirm whether this was answered and share a direct response.",
                    "high",
                )
            )
    rec = [t for t in team if RECOMMEND.search(t["text"])]
    rationale = [t for t in rec if REASON.search(t["text"])]
    nexts = [t for t in team if NEXT.search(t["text"])]
    risky = [t for t in team if risky_promise(t["text"]) or reference(t["text"])[0] == "Contradicted"]
    verified = [t for t in team if reference(t["text"])[0] == "Verified"]
    if rec and not rationale:
        issues.append(
            issue(
                rec[0],
                "Opportunity",
                "Explain the recommendation",
                "A reason is not visible in the recommendation.",
                "Ask what matters to the customer and explain how this fits.",
            )
        )
    if team and not nexts and not partial and (rec or open_q):
        issues.append(
            issue(
                team[-1],
                "Follow-up",
                "Agree on next steps",
                "There is no clear follow-up instruction.",
                "Confirm an owner and a time to reconnect.",
            )
        )
    criteria = []

    def rate(key, rating, reason, turns):
        criteria.append(
            Criterion(
                key=key,
                rating=str(rating),
                reason=reason,
                ids=list(dict.fromkeys(t["id"] for t in turns[:3])),
            )
        )

    def missing(key, na=False):
        rate(
            key,
            "NA" if na else "NO",
            "No relevant request in this interaction."
            if na
            else "Insufficient context for a supported assessment.",
            [],
        )

    if team and customer and not partial:
        rate(
            "needs",
            2 if open_q else 3,
            "A response is present, but a question remains."
            if open_q
            else "A response follows the stated need. Check interpretation.",
            [customer[0], team[0]],
        )
    else:
        missing("needs")
    if team:
        rate(
            "clarity",
            2 if any(t["flags"] for t in team) else 3,
            "Check the flagged wording."
            if any(t["flags"] for t in team)
            else "Readable response with no marked ambiguity.",
            team,
        )
    else:
        missing("clarity")
    if risky:
        rate("claims", 0, "A possible guarantee or catalog conflict needs review.", risky)
    elif verified:
        rate(
            "claims",
            3,
            "Weight matches a synthetic reference. Other details remain unverified.",
            verified,
        )
    else:
        missing("claims", kind == "support" and not rec and not partial)
    if team and qs and not partial:
        rate(
            "answers",
            1 if len(open_q) == len(qs) else 2 if open_q else 3,
            f"{len(qs) - len(open_q)} of {len(qs)} questions have a possible substantive reply. Confirm relevance.",
            [qs[0], team[-1]],
        )
    else:
        missing("answers", not qs and not partial and bool(customer))
    if rationale:
        rate("rationale", 3, "Gives a reason with the suggestion.", rationale)
    elif rec and not partial:
        rate("rationale", 1, "A reason is missing from the visible recommendation.", rec)
    else:
        missing("rationale", not rec and not partial and bool(team and customer))
    if nexts:
        rate("next", 3, "Names a follow-up action.", nexts)
    elif team and (rec or open_q) and not partial:
        rate("next", 1, "Closing response leaves the follow-up unclear.", [team[-1]])
    else:
        missing("next")
    excerpts = [Extract(kind="concern", id=t["id"]) for t in customer[:2]]
    for t in team[:6]:
        text = t["text"]
        section = "reply"
        if t in nexts:
            section = "next"
        elif kind == "consultation":
            if re.search(TOPICS["Remedies"], text, re.I):
                section = "remedy"
            elif re.search(TOPICS["Wearing instructions"], text, re.I):
                section = "wearing"
            elif t in rec:
                section = "recommendation"
            else:
                section = "observation"
        excerpts.append(Extract(kind=section, id=t["id"]))
    return Assessment(
        goal=customer[0]["text"][:250]
        if customer
        else "Confirm who is speaking to establish the customer’s goal.",
        topics=[k for k, p in TOPICS.items() if any(re.search(p, t["text"], re.I) for t in rows)],
        criteria=criteria,
        findings=issues,
        excerpts=excerpts,
        questions=[t["id"] for t in qs],
    )


def grade(criteria, whatsapp):
    applicable = observed = total = 0
    for c in criteria:
        spec = RUBRIC[c["key"]]
        c.update(label=spec[0], weight=spec[1 if whatsapp else 2])
        if c["rating"] != "NA":
            applicable += c["weight"]
        if c["rating"] not in ("NO", "NA"):
            observed += c["weight"]
            total += c["weight"] * int(c["rating"]) / 4
    coverage = observed / applicable if applicable else 0
    return dict(
        coverage=round(100 * coverage, 1),
        score=round(total * 100 / observed) if coverage >= 0.6 else None,
    )


def cite(ids, by_id):
    if any(i not in by_id for i in ids):
        raise SourceError("An evidence reference is absent from this version. Retry the report.")
    return [{"id": i, "quote": by_id[i]["text"]} for i in dict.fromkeys(ids)]


def verify(evidence, by_id):
    if not evidence or any(
        e.get("id") not in by_id or by_id[e["id"]]["text"] != e["quote"] for e in evidence
    ):
        raise SourceError("Evidence did not match this source version.")


def finalize(a, case):
    rows = case["turns"]
    by_id = {t["id"]: t for t in rows}
    if len(a.criteria) != len(RUBRIC) or {c.key for c in a.criteria} != RUBRIC.keys():
        raise SourceError("Incomplete rubric. Retry the evaluation.")
    a = a.model_copy(deep=True)
    check_answers(a, case)
    questions = [e for e in cite(a.questions, by_id) if by_id[e["id"]]["role"] == "customer"]
    question_ids = {e["id"] for e in questions}
    scored = []
    withheld = 0
    for c in a.criteria:
        ev = cite(c.ids, by_id)
        if c.rating not in ("NO", "NA") and not ev:
            # A missing citation must not turn into a low score or invalidate other evidence.
            c.rating = "NO"
            c.reason = "Insufficient context. No source passage was cited for this criterion."
            withheld += 1
        elif c.rating not in ("NO", "NA"):
            verify(ev, by_id)
            if not any(
                by_id[i]["role"] == "team"
                and not MEDIA.search(by_id[i]["text"])
                and not UNCERTAIN.search(by_id[i]["text"])
                for i in c.ids
            ):
                c.rating = "NO"
                c.reason = "Insufficient context or unconfirmed role. Review source before scoring."
            elif (
                c.key == "claims"
                and c.rating == "4"
                and not any(
                    by_id[i]["role"] == "team" and reference(by_id[i]["text"])[0] == "Verified"
                    for i in c.ids
                )
            ):
                c.rating = "NO"
                c.reason = (
                    "No approved reference matches the statement. Verify it before scoring accuracy."
                )
        scored.append({**c.model_dump(exclude={"ids"}), "evidence": ev})
    issues = []
    for f in [*safeguards(rows), *a.findings]:
        ev = cite(f.ids, by_id)
        # A team reply alone cannot establish that a customer question remains open.
        if not ev or (f.category == "Question" and question_ids.isdisjoint(f.ids)):
            withheld += 1
            continue
        verify(ev, by_id)
        if any(
            f.category == i["category"]
            and f.ids == [e["id"] for e in i["evidence"]]
            and (f.category != "Question" or f.title == i["title"])
            for i in issues
        ):
            continue
        status, ref = "Not assessable", ""
        if f.category == "Claim":
            status, ref = (
                reference(ev[0]["quote"])
                if len(ev) == 1 and not risky_promise(ev[0]["quote"])
                else ("Requires verification", "")
            )
            if status == "Verified":
                status = "Requires verification"
        issues.append(
            {
                **f.model_dump(exclude={"ids"}),
                "evidence": ev,
                "verification": status,
                "reference": ref,
                "resolved": False,
            }
        )
    issues.sort(key=lambda i: ["critical", "high", "normal"].index(i["severity"]))
    refs = []
    for t in rows:
        status, label = reference(t["text"])
        if label:
            refs.append(dict(verification=status, reference=label, evidence=cite([t["id"]], by_id)))
    excerpts = []
    for item in a.excerpts:
        cite([item.id], by_id)
        t = by_id[item.id]
        if t["role"] != ("customer" if item.kind == "concern" else "team"):
            continue
        if case["kind"] != "consultation" and item.kind not in ("next", "reply", "concern"):
            continue
        excerpts.append({**item.model_dump(), "quote": t["text"]})
    report = dict(
        version=case["version"],
        withheld=withheld,
        goal=a.goal,
        topics=a.topics,
        questions=questions,
        criteria=scored,
        findings=issues,
        excerpts=excerpts,
        references=refs,
        **grade(scored, case["channel"] == "whatsapp"),
    )
    check_weight(report, case)
    return report


def evaluate(case, *, preview=False):
    rows = case["turns"]
    if preview or not enabled():
        assessment = local(rows, case["partial"], case["kind"])
        engine = LOCAL_ENGINE
    else:
        context = {k: case[k] for k in ["kind", "channel", "partial"]}
        context["turns"] = [{k: t[k] for k in ("id", "role", "text", "flags")} for t in rows]
        prompt = """Assess observable service quality, never conversion, people or the truth of astrology.
Use concise English. goal describes the customer's need, topics are short category names. All questions, ids and id fields contain only the exact turn identifiers. Never append text to an identifier.
For each of the six rubric keys return one criterion with a rating string 0-4, NA (genuinely irrelevant), or NO (not observable). Never provide a numeric rating with empty ids. If there is no team evidence, use NO. Never provide a finding without at least one relevant source id.
Each rubric array is name, chat weight, call weight, then anchors 0..4. Every score needs confirmed team evidence IDs plus customer context as appropriate. Explain specific behavior. No penalties for missing content on partial sources. If reply absent, say no reply visible. Only score responsible claims from observable language and supplied references. No verified facts beyond reference data.
List every customer question in questions, including answered ones. Create a Question finding only for a specific question that still lacks a substantive answer. Its ids must include the customer's question ID. A promise to find the answer later leaves it open. A direct answer about an action or schedule counts as an answer even if fulfillment is pending.
Check each intent separately, even when several questions share one turn. Cite both the request and the partial reply. When a price is quoted but certification is unanswered, follow up only about certification. A quote alone is not a verified price. Do not grade claims 4 without an exact supplied reference. A missing reply on a partial source is a context check, never a performance failure. Use NO for the affected criteria.
When asked whether to proceed now, an instruction to wait for a check is a direct answer. Preserve it in the draft, track the promised check or callback as a Follow-up and do not mark the original question open. Never require an exact time of day. Do not include turn IDs in user-facing prose.
Ordinary service replies and logistics commitments are not product or outcome guarantees. Do not assume missing account checks, policies or extra customer requirements. Use NA on claims for routine service updates without product advice or a risky claim. For partial material use NO when a missing turn could change the assessment.
An explicit refusal to guarantee an outcome is responsible wording. Never flag or penalize that refusal as a promise. Check for separate positive claims, even in the same message. Repeating the same measurement in words and digits is consistent. Do not equate different units.
Other findings: unverified product/domain or misleading claims (Claim), visible missed assistance or weak justification (Opportunity), concrete pending actions (Follow-up). Clarification is ONLY for ambiguous wording, unclear audio or conflicting facts. A clear proposal followed by a request to confirm it is a proposal and follow-up. A missing rationale is an Opportunity. Only include issues supported by specific turn IDs in ids. Zero findings is valid. Mark absolute financial, medical or astrological guarantees critical. Never guess. No recommendation expected on support calls.
Distinguish missing procedural detail from unclear speech. A pending check or a customer instruction to wait is a Follow-up, not a Clarification, when the next action is clear. Do not require unstated business procedures, deadlines or technical details. Preserve stated commitments to contact the customer in next-step excerpts, even if a separate decision is pending. Only use Clarification if you can identify the specific uncertain word, competing interpretations or conflicting statements.
Select complete turns by id as excerpts. concern is customer, others team. Include each clear answer to the customer's questions, including short standalone quantities and the corresponding instructions. Preserve a proposal alongside its confirmation step. Capture key observations, recommendation and stated reason, instructions, remedies and next steps actually present. Exclude retracted, contradictory, ambiguous, unrelated and internal material. Sales/support: only concern, reply, next. No names or URLs added.
Keep a clear gemstone recommendation and its stated reason as a recommendation excerpt even when the gemstone weight was never discussed. Ring size is separate from gemstone weight. An absent weight alone is not ambiguous speech or a coaching fault. A separate check requests that detail. Never infer a weight.
Rubric and synthetic catalog: """ + json.dumps([RUBRIC, CATALOG])
        assessment = claude(
            assessment_schema(tuple(sorted(t["id"] for t in rows))),
            prompt,
            [dict(type="text", text=json.dumps(context, ensure_ascii=False))],
            case["usage"],
        )
        engine = case["usage"]["model"]
    return dict(engine=engine, **finalize(assessment, case))


def draft_for(report):
    """Customer text is an allowlist of complete, traceable extracts and static headings."""
    blocked = {
        e["id"]
        for f in report["findings"]
        if f["category"] in ("Claim", "Clarification")
        for e in f["evidence"]
    }
    options = []
    for ex in report["excerpts"]:
        text = ex["quote"]
        if (
            ex["id"] in blocked
            or risky_promise(text)
            or any(p.search(text) for p in (MEDIA, UNCERTAIN, UNSAFE, DOMAIN))
        ):
            continue
        if blocked and re.search(r"\d|carat|carrot|ratti|grams?|कैरेट|रत्ती", text, re.I):
            continue
        if ex["id"] not in [o["id"] for o in options]:
            options.append(dict(id=ex["id"], label=NAME_MAP[ex["kind"]], text=text))
    if (
        report.get("confirm_weight")
        or blocked
        or any(f["category"] == "Question" for f in report["findings"])
    ):
        options.append(
            dict(
                id="clarify",
                label="To clarify",
                text="The gemstone weight is unconfirmed. Please check it with your advisor."
                if report.get("confirm_weight")
                else "Please confirm the outstanding details with us before proceeding.",
            )
        )
    return dict(
        options=options,
        selected=[o["id"] for o in options],
        greeting="Namaste",
        state="unreviewed",
        version=report["version"],
    )


def render(draft, channel):
    items = {o["id"]: o for o in draft["options"]}
    if len(set(draft["selected"])) != len(draft["selected"]) or any(
        i not in items for i in draft["selected"]
    ):
        raise SourceError("Choose only current source excerpts.")
    email = channel == "email"
    parts = [
        draft["greeting"] + ",",
        "Thank you for speaking with us. Here’s a recap of our conversation.",
    ]
    for i in draft["selected"]:
        item = items[i]
        label = item["label"]
        parts.append((label if email else f"*{label}*") + "\n" + item["text"])
    if email:
        parts.append("Warm regards,\nAstroLaabh")
    return "\n\n".join(parts)
