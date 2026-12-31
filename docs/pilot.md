# A first pilot for the founder

A manager can start the shift by opening a promised outcome or an unanswered delivery question, reading the exact exchange and assigning an owner. An advisor can listen to one ambiguous specification before a customer receives a recap. If certificate questions keep resurfacing, a manager can inspect the underlying cases and test a clearer explanation or an approved product sheet.

**North star** — the share of actionable customer issues resolved within the agreed service window. The denominator is confirmed issues due in the reporting period, including overdue open issues. The numerator requires a recorded resolution by the deadline. Define resolution with operators, agree the deadline by severity and audit a sample of closed cases. Today the app records actions and timestamps. The SLA calculation is a pilot proposal.

## Two-week trial

1. Select consented sessions with a deliberate mix of channels, languages, support, sales and consultation content. Keep a baseline of current manual review time and repeat contacts. Use session-quality material only.
2. Have two operators independently label questions, supporting passages and rubric anchors. Send domain claims to an expert. Compare reviewer disagreement before changing weights. Track reviewer minutes per interaction, time from consultation to approved recap, repeat contacts about the same concern and reviewer-confirmed flag precision.
3. Run the tool alongside manual review. Include low-quality and incomplete inputs, and inspect a random set without flags for missed issues. Review every critical finding and every customer draft. Do not automate delivery.
4. Decide whether to expand based on measured time saved, issue resolution, false positives and missed claims. Do not use a small sample to rank employees. Review permissions, hosting region and retention first.

## Budget example in USD

These are planning assumptions for 100 chats and 50 ten-minute recordings a month. Prices can change. Compare provider invoices and case usage before budgeting a rollout.

| Component | Calculation | Illustrative monthly cost |
| --- | --- | ---: |
| [Claude Haiku 4.5](https://platform.claude.com/docs/en/about-claude/pricing) | 150 reports × (4,000 input tokens × $1/M + 1,000 output × $5/M) | $1.35 |
| Vision extraction at the same rates | 40 images × (1,600 input tokens + 450 output tokens) | $0.15 |
| [Deepgram](https://deepgram.com/pricing) if enabled | 500 minutes × ($0.0058 multilingual + $0.0020 speaker diarization). Planning allowance using listed promotional rates. Recorded-audio rates and discounts may differ. | $3.90 |
| [Railway compute](https://docs.railway.com/pricing/plans) | Average combined API and Postgres use of 0.5 GB RAM × $10 + 0.05 vCPU × $20 per month | $6.00 |
| [Railway volume](https://docs.railway.com/pricing/plans) | 2 GB average at $0.15/GB-month | $0.30 |
| [Vercel](https://vercel.com/pricing) | Personal demo on eligible Hobby usage. For a business rollout budget one Pro subscription before usage charges. | $0 demo / $20 Pro |
| Integration work | No live connectors in this build. A planning placeholder of 24 engineering hours at $25/hour, excluding provider approval lead time. | $600 once |
| Review labor | 150 interactions × 4 minutes × $6/hour | $60.00 |

The illustrative vendor subtotal using hosted models and Pro hosting is **$31.70/month** before taxes, transfer, excess usage, optional integrations and staff time. Railway's $5 Hobby minimum is credited toward eligible usage. The remote build uses existing account resources. Offline speech has no per-minute API fee but increases CPU and memory requirements. Storage varies sharply with video size. A 100 MB upload and a normalized audio copy consume more space than a short chat.

**Observed usage** is separate. The 25-case offline benchmark used zero hosted AI tokens. The [live Claude checks](evaluation.md#live-claude-checks) recorded token usage for three additional submissions. Speech recognition ran on the API server. The case API records model tokens, decoded audio duration, processing seconds and an estimated API charge per case. History shows review actions. The estimate covers recognized Haiku 4.5 responses and successful Deepgram calls only. A provider might bill failed requests, retries or cached inputs differently. No actual hosting bill, labor saving or ROI was measured.
