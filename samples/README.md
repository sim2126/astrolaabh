# Synthetic test material

These files were created for software testing. All names, product records, claims and participants are invented. No person or real conversation is being imitated. Microsoft David and Zira desktop speech read the supplied scripts. The Meet text fixture demonstrates an authorized import format without any live meeting. The MP4 contains a solid-color frame with synthetic audio.

The [expectations](expected.json) are ordered by filename. Each record lists the filename or TXT stem, customer text, reply, expected flag class and evidence turn IDs. Vertical bars separate multiple synthesized lines. Q denotes an unresolved question, C a claim that needs review. The 06-cropped case should be marked incomplete.

The media and chat fixtures are already included. Regenerate the text and audio with `.\scripts\fixtures.ps1` in Windows PowerShell after setup. In the web folder, `node fixtures.mjs` renders the two chat inputs using Chrome. Outputs and limitations are described in the [evaluation report](../docs/evaluation.md).
