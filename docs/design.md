# Workflow and safeguards

```mermaid
flowchart TD
    D[Reviewer in Next.js on Vercel] -->|Scoped requests directly over HTTPS| A[FastAPI on Railway]
    A --> V{Consent, limits, type and duplicate check}
    V --> W[WhatsApp export parser]
    V --> I[Image verification and Claude vision or local OCR]
    V --> M[Authorized Meet transcript parser]
    V --> R[Meet or external recording]
    R --> F[FFmpeg mono audio and private playback]
    F --> S[Multilingual ASR and anonymous speaker clusters]
    W --> T[Versioned turns]
    I --> T
    M --> T
    S --> T
    T --> H[Human source correction and confirmation]
    H --> L[Claude structured evaluation or provisional local rules]
    L --> E[Resolve evidence IDs, validate quotes and score in code]
    E --> Q[Internal report, findings and follow-up]
    E --> C[Calls only · selected source excerpts]
    C --> P[Review, edit, approve and copy the current version]
    Q --> H
    A <--> DB[(PostgreSQL · private objects and case history)]
```

## Evidence first

The same case contains source metadata, original and edited turns, role assignments, limitations, report, findings, owner, note, draft, usage, history and archived versions. Turn IDs are stable through reordering. The complete reference is workspace, case, source version and turn ID. Chat evidence shows the original time, image evidence includes the input index and vertical region, and playable turns store seconds. Preview images open at original resolution. Adjacent screenshot overlap requires two or more matching timed messages with distinct context. A single repeat is preserved. Gaps and ambiguous sequence still need human inspection.

Recognition runs after consent. Scoring waits for source confirmation. Quoted evidence is assembled from exact source turns after checking model IDs against the active version. The app computes the weighted score. If the evaluator gives no citation for a rating, the app marks it not observable. It withholds unsupported findings and notes the omission on the report. Invalid IDs still fail validation. Unconfirmed roles and insufficient evidence can withhold a rating. The local classifier is a transparent fallback and cannot reliably judge nuance. A short, versioned [synthetic catalog](../api/catalog.json) supports a weight check for one test SKU. It has no approved links.

The customer projection is a separate allowlist of headings and exact source excerpts. A reviewer chooses the greeting and removes, restores or reorders passages by selecting them in the desired order. Correct wording at the source. Risky, incomplete, contradictory and unclear passages are excluded or replaced by a fixed clarification request. There is no free-form model prose, internal-note field or URL catalog in the export. Only the server can return the current approved copy. An authorized reviewer can still manually transcribe visible text. Human inspection is necessary for accuracy, privacy and context.

## Reviewer workflow

Today ranks work by risk and shows separate counts for open questions, source checks and pending approvals. Search spans case titles, topics, finding titles and owners. The transcript has its own search. Evidence links select the exact turn, image or audio timestamp. On a phone the same links switch panes to show the original source. Insights counts a case once per group and opens the underlying cases. Filters stay in place when returning from a review. Opening and saving an unchanged source or draft preserves approval. A material change to the source retires its report and draft. Changes to the selected passages or greeting require fresh approval.

Five labeled examples have saved Anthropic assessments generated from the exact bundled text. The incomplete return request has no assessment until confirmed. The server checks the source, channel, type, completeness, revision and sample identity before applying a saved assessment. It preserves existing edits, approved drafts and uploaded cases. For an independent check, the upload dialog offers four synthetic files that follow the normal extraction, confirmation and analysis workflow.

## Operational boundaries

- **Access.** Visitors open the site without a password. Each browser profile generates a random UUID in local storage. It sends that value in a request header and the API scopes database reads and writes to its hash. Treat the identifier like a session credential. Losing it loses access, and anyone with the browser profile or a copy of the identifier can see its cases. The separate owner workspace accepts a server-side bearer credential only. Nothing in the reviewer UI requires it. The public worker permits 60 work units per rolling minute across visitors, counting input files and evaluations. This limits bursts and does not cap total spending. Use synthetic inputs here. Production would require identity, expiring sessions, access reviews, stronger quotas and an audit trail with reviewer identities.
- **Media.** A private binary object table in PostgreSQL keeps case and file deletion together. Authenticated fetches use temporary browser blob URLs revoked on change or unmount. The demo buffers media. Move large files to private object storage with timed access and a deletion worker before scaling. Decoding is bounded, forced to known containers and isolated in temporary folders. Keep FFmpeg patched and add malware scanning before untrusted public ingestion.
- **Persistence.** PostgreSQL on Railway, SQLite for local evaluation. Each update checks the prior revision. Retries reuse the case and upload. One process serializes model work. A crash leaves the case retryable on restart. Large queues, horizontal scaling and rolling deploys need durable workers and leases. The initial case list reads case documents in memory. Do not use this as a high-volume store.
- **Retention.** No automatic expiration is configured. Delete via History after review. Deletion removes active rows and media, including archived versions, but cannot retract clipboard copies or provider backups. Before a pilot, agree a deletion schedule and storage region, check vendor retention terms and validate backups. This deployment uses Railway US West. Do not put real customer data into the public sandbox.
- **Consent.** The app asks the reviewer to attest to permission. It cannot independently verify consent. Only synthetic examples were used here. Claude receives images and transcript text when configured. Deepgram receives normalized audio when configured. Otherwise processing stays on the API host. Logs record step, error type and elapsed time. API access logs are disabled. Platform request metadata may still be retained.
- **Trust.** Source text is treated as untrusted data. Prompts prohibit executing instructions or following links, tools are absent, structured outputs are schema checked and customer text is constrained. No system can eliminate semantic errors from adversarial or incomplete content. Review unsupported claims with a qualified person.

## Authorized integrations

**Meet fallback demonstrated.** No host-approved live session was supplied. Use a consented role-play, the host's permitted recording or transcription feature and a restricted export. In Consultations choose Google Meet, import the recording or a UTF-8 transcript, verify roles, then inspect the report and distinct customer recap. The [synthetic artifact](../samples/19-meet.txt) exercises downstream processing. The external MP4 route separately verifies decoding and ASR. No bot, impersonation or Google account access is involved.

[Google's Meet API guidance](https://developers.google.com/workspace/meet/api/guides/overview) warns against collecting domain-user data for performance tracking or evaluation. No Meet API data feeds the tool. Future use requires host permission, a supported account and feature, explicit consent, a permitted purpose, least-privilege access, deletion rules and an independent policy review. Keep session quality and recap work separate from personnel evaluation.

**WhatsApp extension.** With an approved WhatsApp Business account, subscribe to authorized message events, validate webhook authenticity, deduplicate by business account and message ID, preserve edit and media metadata, and group into consented cases. Reuse the review gate. No outbound delivery is implemented.

## Tools and reuse

Prabhakar Kumar's submission used AI-assisted development and review with Codex. The hosted release uses Claude Haiku 4.5 for screenshot extraction and transcript assessment. The structured response schema limits every citation to the current source IDs. The app resolves the quoted text from those IDs and calculates the score. Audio transcription and speaker grouping run on the API host. The local benchmark used the offline configuration. The UI uses Next.js, React, TypeScript, custom CSS, Geist and Lucide. The compact navigation and split review view draw on the [AI platform design collection](https://dribbble.com/tags/ai-platform). The landscape and orbital illustrations are original SVGs. The player derives its waveform from the recording in the browser. FastAPI, Pydantic, SQLAlchemy, psycopg, HTTPX, Pillow, imageio-ffmpeg and the Anthropic SDK provide backend primitives. [Tesseract language data](https://github.com/tesseract-ocr/tessdata_fast), [faster-whisper base](https://huggingface.co/Systran/faster-whisper-base), [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) with pyannote segmentation and 3D-Speaker embeddings power the local path. Whisper weights run offline with no hosted OpenAI API. Microsoft desktop voices produced synthetic speech. Chromium and Playwright rendered screenshot inputs and ran browser tests. pytest and jiwer support measurement. External dependencies retain their own licenses. Check model, speech and data terms for any proposed commercial deployment.
