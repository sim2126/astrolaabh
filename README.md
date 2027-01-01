# AstroLaabh · Conversation intelligence

[Open the demo](https://astrolaabh-seven.vercel.app) · [Watch the walkthrough](https://astrolaabh-seven.vercel.app/walkthrough/) · [Assignment checklist](docs/review.md) · [Founder note](docs/pilot.md) · [Test report](docs/evaluation.md) · [Rubric](docs/rubric.md)

A workspace for checking customer conversations, acting on open questions and approving source-backed call recaps. Start on **Today**. Select a case, open a finding and follow the quotation to the original turn. Each score has a rationale, evidence and a visible coverage limit.

![A priority queue of synthetic conversations](docs/screens/today.png)

## Try it in two minutes

Compare two decisions in [WhatsApp analysis](https://astrolaabh-seven.vercel.app/#new/whatsapp). **Chat export** and **Screenshot** show the same price quote. In the full export, follow up on the unanswered certificate question. In the screenshot, check for more messages before judging the reply. Then use [Meet transcript](https://astrolaabh-seven.vercel.app/#new/meet) to compare the management assessment with the customer recap. The advisor recommends an emerald and gives a reason. The customer still needs to confirm its weight. See the [step-by-step checks](docs/review.md).

The [interactive guide](https://astrolaabh-seven.vercel.app/#guide) opens the examples in your browser. The [captioned video](docs/walkthrough.mp4) also works offline. It shows synthetic inputs, including both Google Meet transcript import and external call upload.

Open [Ruby authenticity check](https://astrolaabh-seven.vercel.app/#case/sample-1) for an example of a critical finding. Select the quotation to see the exact message behind the flag. Open **Score breakdown** to inspect the six criteria, their weights, reasons and evidence. These labeled synthetic examples open with saved assessments.

1. Open [Blue sapphire consultation](https://astrolaabh-seven.vercel.app/#case/sample-0) in a fresh browser session. All preloaded records are synthetic. The four utterances in this particular case were aligned by hand to an included speech clip. A missing amount is intentional.
2. Click the quotation at 00:10. Listen, then inspect **Customer draft**. The unclear amount is omitted. Try approving the clarification version.
3. Use **Edit source**, change the third turn to `Five carats.`, mark it checked, save and confirm. The old approval is retired. Check **History** for prior text and saved selections.
4. Review the new draft, adjust the greeting or included source passages, approve, reload, then copy either format. The server checks the revision again. There is no send action.
5. In **Follow-up**, assign a reviewer and record a note. Resolve or reopen an individual finding separately. Use **Insights** to see repeated concerns by channel, date and confirmed team member. Hide samples when inspecting a real pilot.

**The reviewer only needs the [demo link](https://astrolaabh-seven.vercel.app).** For a fresh AI analysis, select [New analysis](https://astrolaabh-seven.vercel.app/#new/whatsapp) → **Chat export**, confirm permission and choose **Review source**. Check the messages and select **Confirm & analyze**. Verify the suggested roles and select **Run analysis**. The screenshot, support call and Meet transcript options also upload real synthetic files. Each one passes through the same workflow as a file selected from disk.

Cases are stored on the server and linked to this browser profile. Delete a case in **History** before clearing site data or closing a private browsing session. Sending someone the site URL opens their own workspace. A person using your browser profile can access your cases.

### New inputs

| Route | Accepted files | Limits and review |
| --- | --- | --- |
| WhatsApp export | UTF-8 TXT with numeric date, time and sender | One file, 1 MB. Android and bracketed iOS forms, multiline bodies, notice filtering. Date strings are preserved. |
| WhatsApp images | PNG, JPG, JPEG | 1–20 in upload order, 6 MB and 16 megapixels each, 40 MB combined. One still frame per file. Verify image regions, speaker side, order and overlap. Starts as partial. |
| Google Meet | Authorized test TXT or recording | Import fallback. Plain text uses `[00:05] Person: message` or `Person: message`. Convert Google Docs or caption exports first. No bot joins a meeting. |
| Recording | MP3, PCM-compatible WAV, M4A or MP4 with a decodable audio stream | One file, 100 MB and 30 minutes. FFmpeg produces a timeline-aligned audio track. Test consultations, sales and support share the same review flow. |

All routes accept up to 500 turns, 80,000 characters total and 6,000 per turn. MB is decimal. Choose an authorized file, set its type, acknowledge permission and inspect the result. **Edit source** assigns roles per speaker or per turn. Only enter a verified person's name. Mark incomplete sources and double-check weights, dates and unclear audio. A duplicate file set in the same channel and call type reopens the saved case.

Try the [guarantee chat](samples/03-guarantee.txt), [cropped export](samples/06-cropped.txt), [screenshot](samples/20-chat.png), [Meet test transcript](samples/19-meet.txt), [support WAV](samples/22-support.wav), [noisy Hinglish M4A](samples/23-noisy.m4a) and [sales MP4](samples/24-sales.mp4). [Measured outputs](docs/runs/) include full examples and failed recognitions. Review output before use. Never upload private customer data without the required authorization.

## What runs

- **Verified on the hosted build** — Vercel serves a Next.js static export. FastAPI on Railway accepts uploads directly and stores cases and media in PostgreSQL. Claude Haiku 4.5 reads screenshots and assesses transcripts using [structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs). Local multilingual speech recognition and speaker clustering run on Railway before the transcript is sent to Claude. See the [recorded live results](docs/runs/claude.json).
- **Sample cases** — five saved assessments in [sample_reports.json](api/sample_reports.json) were generated by Claude from the bundled synthetic conversations. The incomplete return request waits for source review. Opening a case incurs no model call. A source change retires the previous approval. Confirming it creates a new assessment. The API only reuses a saved report for a matching, unmodified built-in case.
- **Analysis** — new inputs use the server's configured model after the source check. Model and usage metadata are available on the API response for evaluation. History focuses on case revisions and reviewer actions. Local installations without `ANTHROPIC_API_KEY` use Tesseract and a limited rule-based rubric for new files.
- **Optional** — `DEEPGRAM_API_KEY` selects [Nova-3 multilingual](https://developers.deepgram.com/docs/nova-3-language-prompting) and [diarization](https://developers.deepgram.com/docs/diarization) for recordings. Absent a key, the CPU models run on the API host. No OpenAI API calls or API credits are used. A configured provider failure is surfaced for retry.
- **Proposed** — live meeting capture, WhatsApp webhooks, verified commercial catalog, automatic escalation, multi-tenant access and production retention controls. The demonstration imports authorized artifacts only.

## Local setup

Use Python 3.12, uv, Node 22 and npm. Run from the repository root. The setup downloads open model weights, OCR data and a packaged FFmpeg executable. Allow several GB for package caches and builds.

```powershell
uv sync --frozen --python 3.12
uv run python scripts/models.py
npm --prefix web ci
uv run uvicorn api.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

In a second terminal run `npm --prefix web run dev -- --hostname localhost --port 3000` and open [localhost:3000](http://localhost:3000). Use this exact host for CORS. Shut down with Ctrl+C. SQLite defaults to `.data/cases.db`. Set `DATABASE_URL` to a PostgreSQL URL for persistent shared storage. The initial schema is created at startup. Run one API process.

Create or edit the ignored root `.env` using [.env.example](.env.example) as a guide. Use `ANTHROPIC_MODEL` to change the default `claude-haiku-4-5`. Restart the API after changes. Keep all keys on the API side. Local testing needs neither a subscription nor a provider key. The hosted demo is already configured. The deployment owner can run `.\scripts\enable-claude.ps1` to rotate the key after changing it locally. The script checks model access, streams the key to the named API service via stdin and checks the deployment.

### Tests

```powershell
uv run pytest -q
uv run python -m scripts.benchmark
npm --prefix web run check
npm --prefix web run build
npm --prefix web test
```

The browser suite expects running services and Chrome. It uses fresh browser profiles, edits synthetic cases and deletes its own uploads. Use a new `DATA_DIR` and unset `DATABASE_URL` for a local run. The benchmark forces a temporary database and no vendor keys. Its optional `--providers` switch enables configured services and may incur charges. The hosted smoke test `uv run python scripts/smoke.py --claude` explicitly checks paid text, vision and transcribed call processing for this deployment. See [results and limitations](docs/evaluation.md).

For an authorized production check, set `TEST_URL` to the hosted origin and `TEST_CLAUDE=yes` before running the browser suite. This uses paid requests. It checks the engine and output token count in responses to fresh submissions. It also checks the [saved sample report](docs/screens/claude.png), [upload dialog](docs/screens/new-analysis.png) and [Insights](docs/screens/insights.png). To regenerate the five bundled assessments intentionally, run `uv run python -m scripts.sample_reports` with an authorized Anthropic key. This incurs five paid requests.

### Deploy with the CLIs

1. Sign in using `npx --yes @railway/cli login` and `vercel login`. Create or link a dedicated Railway project. Add an empty service named `api` and a Postgres database. Generate an HTTPS domain targeting port 8000.
2. Set the API's private variables `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `PORT=8000`, `WEB_ORIGIN` equal to the exact Vercel production origin, and a strong random `WORKSPACE_KEY` of at least 20 characters. This last key protects the separate owner API workspace. Visitors never need it. Set provider keys via Railway's private variables or the supplied stdin script after confirming the project with `npx --yes @railway/cli status`. Never put them in Vercel or Git. Anyone with the site link can trigger paid inference while enabled.
3. Run `.\scripts\deploy.ps1` from the linked root. It stages an allowlist and uses the Railway CLI. Check `/health`. The Docker build fetches CPU models and system OCR data. The bundled synthetic audio is the only committed media used at API runtime.
4. Create the Vercel project, then run `.\scripts\publish.ps1 -ApiUrl https://YOUR-API-HOST -Scope YOUR-VERCEL-SCOPE`. The script builds the frontend with only the public API URL and deploys `web/out`. Update `WEB_ORIGIN` if the assigned alias differs. Use the production URL for the reviewer session.

[Architecture and safeguards](docs/design.md) · [Economics and rollout](docs/pilot.md) · [Evaluation](docs/evaluation.md) · [Source and service disclosure](docs/design.md#tools-and-reuse)
