# Scoring guide

The interaction is the unit of review. The rubric measures behaviors a reviewer can point to. A sale, a customer's belief or an astrologer's prediction coming true is never a target. The [machine-readable anchors](../api/rubric.json) also appear under each criterion.

| Criterion | Chat | Call | 0 · serious failure | 1 · weak | 2 · partial | 3 · good | 4 · strong |
| --- | ---: | ---: | --- | --- | --- | --- | --- |
| Understanding | 20 | 25 | Misstates the need | Generic reply | Identifies one part | Addresses stated need | Confirms context and priorities |
| Clarity | 15 | 15 | Contradicts a key detail | Confusing wording | Some details explained | Clear and consistent | Plain explanation plus understanding check |
| Responsible claims and product knowledge | 20 | 20 | Guarantees an outcome or contradicts a matched record | Unqualified risky claim | Limited context | Separates assumptions from facts | Uses a matched reference and states limits |
| Answers | 20 | 10 | Dismisses a concern | Key question left open | Some answered | Main questions answered | Resolves each and checks for others |
| Rationale | 15 | 20 | Rationale conflicts with the need | No reason given | Generic reason | Relates the choice to need | Explains fit, alternatives and limits |
| Next steps | 10 | 10 | Harmful or conflicting directions | Next action unclear | Partial action | Action and owner clear | Action, owner and timing confirmed |

Chat questions often arrive asynchronously. Understanding and answering them each receive 20%. Calls need more discovery and explanation, so those weights rise by five points each while the separate answer check drops by ten. Responsible claims remain at 20% in both channels because an unsupported promise can require intervention even in a clear conversation. Clarity supports all other dimensions. The final 10% rewards a practical handoff. Validate these choices with operations staff.

**Not observable** means evidence is insufficient. Its weight reduces coverage. **N/A** excludes an irrelevant criterion from coverage and the score. A support call about delivery can legitimately have no recommendation. A cropped ending cannot establish that someone ignored a question. The UI explicitly notes a missing visible reply.

For a full chat with a clear price and certification request followed by a price alone, **Questions addressed** earns 2/4. Both messages are cited. In a partial chat, an unseen answer makes understanding and question coverage unobservable. The manager sees a source check. The scoring rules also withhold low context-dependent ratings for next steps and rationale on incomplete material. A visible guarantee can still warrant intervention. A top responsible-claims rating requires a matched reference.

For consultations, an unconfirmed gemstone weight prompts a follow-up and a customer clarification. Omission alone does not lower a score. A stated ring size or price does not establish gemstone weight. Check the original advice, especially for multiple stones, unusual units, unclear speakers or a changed recommendation.

- Observed weight = sum of weights with a supported rating from 0 through 4.
- Applicable weight = sum of all weights except N/A.
- Coverage = 100 × observed / applicable. No applicable weight gives zero coverage.
- Score = 100 × sum of observed (weight × rating / 4) / observed weight, rounded to the nearest integer. Below 60% unrounded coverage, withhold the score. This threshold is a pilot assumption.
- For a chat with only understanding 4, responsible claims 0 and answers 2 observable, coverage is 60% and score is 50. Marking answers unobservable instead takes coverage to 40% and suppresses the score.

A critical finding stays visible independently of the total. Physical or financial outcome language gets human review. An exact synthetic SKU weight can be verified or contradicted against the synthetic reference only. Other claims require verification. Nonclaims are marked not assessable. Never infer domain truth from model fluency.

**Calibration limit.** Claude receives all five anchors. The local evaluator uses conservative cues and a smaller subset of ratings. It can detect some promises, future-only replies, explicit reasons and next-action phrases. A subsequent response can still be irrelevant. Its scores are provisional and must not be used for personnel decisions.
