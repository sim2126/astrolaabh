# Reviewing AstroLaabh

[Open the workspace](https://astrolaabh-seven.vercel.app/) · [Watch by chapter](https://astrolaabh-seven.vercel.app/walkthrough/) · [Download the MP4](https://astrolaabh-seven.vercel.app/walkthrough.mp4)

Use a fresh browser profile to see the original synthetic examples. No sign-in or reviewer key is needed. Keep this public demo to synthetic or authorized test material. The workspace is attached to the current browser profile. Open **History** to delete an upload after testing.

## Task 1 · WhatsApp

Try the same exchange twice. The customer asks for a price and a lab certificate. The advisor quotes ₹8,500. These synthetic inputs have the same two messages, but support different decisions about follow-up.

1. In [WhatsApp analysis](https://astrolaabh-seven.vercel.app/#new/whatsapp), choose **Chat export**. Confirm permission, choose **Review source**, check both turns, then **Confirm & analyze** and **Run analysis**. The [full export](../web/public/examples/certificate.txt) belongs under **Open questions**. Click the evidence for both sides of the exchange. Assign someone to verify certificate availability and reply.
2. Repeat with **Screenshot**. Compare the [image](../web/public/examples/price.png) with the extracted messages. Leave this excerpt incomplete. For this example, confirm **Left** as **Customer** and **Right** as **Team**. The question belongs under **Source checks**. The next action is to check the rest of the chat. The missing reply cannot justify a low score.

| What to inspect | How to reproduce it |
| --- | --- |
| Exported conversations | Choose [New WhatsApp analysis](https://astrolaabh-seven.vercel.app/#new/whatsapp), then **Chat export**, or upload a [short TXT](../samples/03-guarantee.txt). Confirm permission, inspect the messages, confirm the roles and run the analysis. |
| Screenshot extraction | Choose **Screenshot** or upload the [price chat](../samples/20-chat.png). Compare the visible text with the image. For this sample the left speaker is the customer and the right speaker is the team. Use **Edit source** to correct text or change order. A screenshot starts as an incomplete conversation. |
| Score and evidence | Open [Ruby authenticity check](https://astrolaabh-seven.vercel.app/#case/sample-1). Click the 10:22 quote, then expand **Score breakdown** and a rating guide. Check the precise anchors, coverage and rationale in the [scoring guide](rubric.md). |
| Accuracy and missing context | Compare an [exact synthetic SKU match](../samples/04-reference.txt) with the [incomplete conversation result](runs/06-cropped.json). Only the synthetic SKU weight is verifiable here. Domain effects need expert review. An unobservable criterion adds no penalty. |
| Management and coaching | Choose **Follow-up** to set an owner and a private note. Open [Insights](https://astrolaabh-seven.vercel.app/#insights), filter by channel and open a category or a confirmed team member to see individual cases. Leave uncertain identities blank. |

## Task 2 · Meet and external recordings

| What to inspect | How to reproduce it |
| --- | --- |
| Meet fallback | Open [Google Meet import](https://astrolaabh-seven.vercel.app/#new/meet) and choose **Meet transcript**. The [synthetic transcript](../web/public/examples/consultation.txt) gives a reason for an emerald, asks the customer to wait for size confirmation and promises a call tomorrow. Check the management findings and **Customer draft**. Ring size does not establish gemstone weight. The draft should ask the customer to confirm the weight and keep internal ratings private. No live meeting was joined or captured. |
| External call | Open [Recording upload](https://astrolaabh-seven.vercel.app/#new/recording), choose **Support call**, or upload the [sales MP4](../samples/24-sales.mp4). Verify the type before submitting. Play the recording and confirm speaker labels or leave them unconfirmed. Check the quoted evidence, next steps and how the rubric handles non-consultation calls. |
| Unclear advice | Open the [sapphire sample](https://astrolaabh-seven.vercel.app/#case/sample-0). The source is hand-aligned for this exercise. Click the quote at 00:10 and check how the draft handles an unconfirmed quantity. |
| Approval and correction | In the synthetic example, approve the first safe draft. Edit the third turn to match the recording, mark the uncertainty checked and confirm the corrected source. The prior approval is retired. Approve the new version and test the WhatsApp and email copies after reloading. The app sends nothing. |

## Reference materials

- [Supported formats, limits and setup](../README.md#new-inputs) cover upload formats, maximum sizes, local development and deployment.
- [Architecture and workflow](design.md) covers extraction, storage, AI tools, reuse, human review, consent, retention and possible live integrations.
- [Scoring guide](rubric.md) explains why chats and calls use different weights and when a score is withheld.
- [Evaluation and errors](evaluation.md) distinguishes the 25-case offline benchmark from live model checks. [Sample outputs](runs/) include actual transcripts and failed recognition examples.
- [Pilot plan and cost assumptions](pilot.md) give a staged rollout and separate operating costs from review labor.

The saved examples use prepared assessments. New uploads go through extraction and source confirmation. Repeating an identical upload in the same channel and call type opens its existing case. To repeat a test from scratch, use a fresh browser profile or delete the earlier test case first.
