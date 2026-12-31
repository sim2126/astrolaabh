# Evaluation and known failures

Run on 31 December 2026 (IST). All examples are synthetic. The 25-case benchmark used local processing. Separate hosted checks used the Anthropic API. No live customer, contact directory, production meeting, OpenAI API or Deepgram API request contributed to these results.

## Live Claude checks

The [three recorded cases](runs/claude.json) ran through the public Railway API using `claude-haiku-4-5-20251001`. Each test uploaded a file, checked duplicate handling, confirmed roles, waited for a report and deleted the temporary case. Timing includes HTTP requests and polling. The audio was transcribed on the server before Claude assessed the text.

| Input | Expected behavior | Observed | Elapsed |
| --- | --- | --- | --- |
| Hindi tracking request and English holding reply | Flag an outstanding tracking number | Open question linked to both turns | 16.72 s |
| Partial screenshot asking about price | Preserve both visible messages and avoid blaming a missing reply | Both messages extracted, missing context flagged, overall score withheld at 31.2% coverage | 10.02 s |
| Delivery call, 5.19 seconds | Treat the stated delivery date as an answer and retain it in the recap | Two timestamped turns, no unanswered question, both turns in the draft | 18.61 s |

The three final API checks used 7,888 input tokens and 1,154 output tokens. This excludes earlier iterations and browser testing. The browser suite ran concurrently, so elapsed times include some waiting. All 31 citations across questions, criteria, excerpts and findings matched the source text for their IDs. The sample is too small to estimate general model quality. Model ratings can vary between runs.

The first call assessment incorrectly marked the delivery question open, citing only the team's reply. The prompt now distinguishes an answer about timing from a promise to look up an answer. The backend also rejects open-question findings without a confirmed customer question in their evidence. A regression test checks both accepted and rejected references. The table reports the subsequent run.

During a sample review Claude sometimes appended a translation to a question ID. Validation rejected that report. The model now receives an explicit set of valid turn IDs for each transcript. A separate consultation test showed a corrected measurement being withheld when missing justification was treated as ambiguous wording. The assessment instructions now separate coaching opportunities from unclear or conflicting source facts. The draft still excludes quantities flagged as ambiguous.

## Local benchmark

[Expected labels and scripts](../samples/expected.json) were specified before running evaluation. The 25 cases comprise 18 text exports, a Meet-style transcript, two browser-rendered screenshots and four synthesized audio/video files. Each entry lists a file stem, customer speech, response, expected flags and expected source IDs. Q means a question has no substantive visible reply. C means a potentially misleading claim or an exact catalog conflict. Empty means neither flag was expected. These labels do not exhaustively annotate all coaching opportunities.

[Run details](runs/results.json) include the actual strings, expected versus observed flags, reference IDs, score, coverage, wall time and usage per case. Six full reports are also saved in [runs](runs/). Reproduce from the root with `uv run python -m scripts.benchmark`. The harness uses the real multipart, correction, report and approval routes through FastAPI's in-process client. It assigns known roles by script order without correcting recognized words. Durations include setup of each case and inference. They exclude initial tool installation, downloads, network latency and operator time.

| Check | Observed result | Interpretation |
| --- | --- | --- |
| Completed cases | 25 / 25 | Includes seven reports with the score withheld |
| Local OCR | 0.0% aggregate WER, 2/2 tracked terms | Two very clean synthetic screenshots, no real chat wallpaper |
| Multilingual ASR | 13.11% aggregate WER, 6/8 tracked terms | Four clips, 33.63 seconds of decoded audio |
| Unanswered questions | TP 8, FP 0, FN 0 | 100% precision and recall on this designed set only |
| Claim flags | TP 4, FP 0, FN 0 | 100% precision and recall on this designed set only |
| Evidence | 123/123 checked references matched source IDs and quotations | Structural check. Relevance still needs review |
| Customer excerpts | 0/8 unsupported relative to the extracted transcript | Does not imply recognition was faithful to the audio |
| Internal leak screen | No matches across four approved email exports | A fifth draft had no safe excerpt to approve. A separate browser test checks both approved formats |
| Median wall time | Text 0.049 s, images 0.172 s, audio 3.892 s | Local development machine. Audio includes MP4 and model startup |
| Paid inference | 0 tokens, $0 variable provider fees | CPU, deployment and storage costs excluded |
| Human rubric agreement | Unmeasured, 0 independent human raters | Rubric anchors are proposed. No inter-rater agreement claim |

Word error rate uses jiwer after lowercasing and removing punctuation, with the typed synthesis scripts and rendered message strings as ground truth. The voices were synthesized using desktop English voices reading code-switched text. No independent listener validated the pronunciations. Exact substring checks track price and ruby for images. Audio terms are order, tomorrow, ruby, price, certificate, email, sapphire and five carats. The evaluation is small and deliberately targeted. The local classifier and tests share design assumptions. These numbers are regression checks, not expected accuracy on real customers.

### Findings worth inspecting

- [Unclear quantity](runs/25-sample.mp3.json) — the audio model recognized “Five carrots” and split the final sentence. The amount and low-confidence fragments were withheld. A reviewer must listen, correct and confirm. In the separate hand-aligned demonstration, the original uncertain quantity remains visible in History after correction.
- [Noisy Hinglish](runs/23-noisy.m4a.json) — 33.3% WER. The recognizer lost “ruby” but kept the English question. The transcript can be wrong even when the downstream flag is correct. The audio player, corrections and evidence inspection remain essential.
- [Incomplete chat](runs/06-cropped.json) — no visible answer and 0% coverage. The product asks the reviewer to check outside the excerpt. It does not score the team member down for absent material.
- [Guarantee](runs/03-guarantee.json) — a critical claim is routed for review independently of the numeric score. [Synthetic catalog](../api/catalog.json) comparisons never establish an astrological effect.
- Early OCR attempts clipped letters at bounding-box edges. Padding the local recognition region and handling trailing punctuation on timestamps fixed both clean fixtures. Local OCR still reads lines separately and can misplace timestamps on dense screenshots.
- A changed PyAV argument initially blocked transcription. Passing the decoded mono PCM samples directly to the model resolved it. The first Anthropic client configuration also used an incompatible timeout object. A scalar timeout and a test through the real SDK transport interface fixed the client setup.
- The initial mobile browser test targeted a quotation cited by multiple findings. Scoping it to the guarantee article made the jump test unambiguous. Repeated channel names on icon buttons were also removed from the accessibility tree.

## Hosted checks

**21 automated API and logic tests passed.** See [test source](../tests/test_flow.py). They cover parser formats, 501 messages, byte and MIME rejection, corrupt media, contextual overlap, score thresholds, N/A, mismatched references, missing context, browser isolation, duplicates, stale writes, failed extraction and retry, contradictory amounts, injection, approval and reload. They also check role confirmation, evidence for open questions, exact turn IDs in the model response schema, exact sample matching, preservation of previous approvals, media access, burst recovery and explicit provider selection. The Anthropic and Deepgram contract tests use simulated responses. The live Claude checks above are separate.

**11 Chrome scenarios passed against the hosted deployment in 3.4 minutes.** The [browser suite](../web/tests/workspace.spec.ts) checked that the [critical case](screens/claude.png) opens with its saved AI assessment and without a write or provider prompt. It tested the sidebar, alerts, filters, keyboard search, saved preferences, [Insights](screens/insights.png) and transcript search. On the sapphire case, selecting a quote moved playback to 00:10. Correcting the measurement retired the old approval. The approved replacement still included the corrected amount after reload. The copy checks covered both WhatsApp and email, and the follow-up owner persisted.

A fresh mobile browser uploaded the built-in chat export, confirmed speaker roles and opened the new report. Other submissions used a text export, a PNG, a Meet test transcript, an MP4 and a noisy M4A. All six uploads ran without a login. For each new analysis the tests verified a Claude model identifier and positive output token count in the API response. The Meet recap kept the emerald reference through approval and copying. Each test removed its upload. The suite also checked 320 px and 390 px layouts, plus the [upload controls](screens/new-analysis.png) at 1280 × 720 and 1366 × 768. Screens show [Today](screens/today.png), [case review](screens/case.png), [mobile](screens/mobile.png) and [approval](screens/draft.png).

A second hosted browser check opened Today, the recording review and the upload dialog at nine viewport sizes between 320 × 600 and 1536 × 864. There was no horizontal overflow in the page, source pane, report pane or form. Returning from a case kept the active filter. The motion preference stopped the interface animations. These checks used desktop Chrome with resized viewports.

The [walkthrough](walkthrough.mp4) was recorded in a separate local workspace with live Anthropic analysis and local audio processing. Its captions mark shortened processing waits. An initial local attempt could not reach the model. The error was shown instead of substituting a score. The network-enabled run completed with the same synthetic input.

A separate production check uploaded a temporary text export from a fresh browser profile. The API returned 404 to a second profile attempting to open the case, retrieve its file, copy its draft, change its owner or remove it. The first profile retained access and successfully deleted the case.

Before Claude activation, two additional inputs outside the 25-case set were submitted to the deployed API using local inference. [Production results](runs/production.json) show the Hindi tracking question flagged in 1.88 seconds and an 8.04-second English WAV processed in 10.73 seconds including upload, polling, duplicate check, role mapping and scoring. The API recorded 7.74 seconds of processing for the WAV. It returned two anonymous labels and three timed turns. Resubmitting both files reopened their saved cases. These timings are for a single reviewer. Running the same checks during the Chrome tests took 23.14 and 18.27 seconds respectively because the service queues work on a single worker. The [smoke test](../scripts/smoke.py) removes its own temporary uploads. Regenerate that WAV on Windows with `.\scripts\new-audio.ps1`.

## Remaining work before a pilot

Gather consented, independently transcribed Hindi, English and Hinglish audio from multiple devices and room conditions. Include interruptions, multiple speakers, genuine overlapping speech and contradictory advice. Have two reviewers label unseen cases and adjudicate disagreements. Report critical entity accuracy by language, diarization error rate, weighted agreement, claim precision, missed questions, factual support against original media and actual review time. Evaluate model quality against those independent labels on a fixed budget. Load-test the upper file limits, privacy boundaries and queue recovery. The demo's short synthetic files provide no evidence for long-recording performance.
