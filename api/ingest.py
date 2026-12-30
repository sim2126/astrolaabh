from __future__ import annotations

import base64
import os
import re
import subprocess
import time
import wave
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from typing import Literal

import httpx
import imageio_ffmpeg
from PIL import Image, ImageOps

from .providers import SourceError, Strict, claude, enabled

# Dates are preserved verbatim. A numeric date can be ambiguous across locales.
CHAT = re.compile(
    r"^\[?(\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+(?:at\s+)?\d{1,2}:\d{2}(?::\d\d)?\s*(?:[ap]\.?m\.?)?)\]?\s*(?:[-–]\s*)?(.+)$",
    re.I,
)
MEET = re.compile(r"^(?:\[?((?:\d{1,2}:)?\d{1,2}:\d{2})\]?\s*[-–]?\s*)?([^:]{1,90}):\s*(.+)$")
MEDIA = re.compile(
    r"media omitted|attachment omitted|attached:|voice message omitted|this message was deleted|file attached|मीडिया शामिल नहीं",
    re.I,
)
UNCERTAIN = re.compile(r"\[(?:unclear|inaudible|unknown|\?)[^\]]*\]|�|\?{2,}|अस्पष्ट", re.I)
TYPES = {
    "txt": {"text/plain"},
    "jpg": {"image/jpeg", "image/jpg"},
    "jpeg": {"image/jpeg"},
    "png": {"image/png"},
    "mp3": {"audio/mpeg", "audio/mp3"},
    "wav": {"audio/wav", "audio/x-wav", "audio/wave"},
    "m4a": {"audio/m4a", "audio/x-m4a", "audio/mp4"},
    "mp4": {"video/mp4", "audio/mp4"},
}
MB = 1_000_000


def validate(ext, mime, channel, raw):
    if not raw:
        raise SourceError("Empty file. Select a conversation or recording.")
    if ext not in TYPES or mime not in TYPES[ext] | {"", "application/octet-stream"}:
        raise SourceError("Unsupported file type. Check the file extension and MIME type.")
    if ext in ("png", "jpg", "jpeg"):
        if channel != "whatsapp" or len(raw) > 6 * MB:
            raise SourceError("Use WhatsApp images up to 6 MB each.")
        try:
            with Image.open(BytesIO(raw)) as im:
                if (
                    im.width * im.height > 16_000_000
                    or im.format != ("PNG" if ext == "png" else "JPEG")
                    or getattr(im, "is_animated", False)
                ):
                    raise ValueError
                im.verify()
        except Exception:
            raise SourceError("Invalid image. Use a JPEG or PNG under 16 megapixels.") from None
        return "images"
    if ext == "txt":
        if channel == "recording" or len(raw) > MB or b"\x00" in raw:
            raise SourceError("Use a UTF-8 text export up to 1 MB for WhatsApp or Meet.")
        return "text"
    if channel == "whatsapp" or len(raw) > 100 * MB:
        raise SourceError("Use a recording up to 100 MB.")
    if not {
        "mp4": raw[4:8] == b"ftyp",
        "m4a": raw[4:8] == b"ftyp",
        "wav": raw.startswith(b"RIFF") and raw[8:12] == b"WAVE",
        "mp3": raw.startswith(b"ID3") or raw[0] == 255 and len(raw) > 1 and raw[1] & 224 == 224,
    }[ext]:
        raise SourceError("The recording header does not match its extension.")
    return "audio"


def turn(speaker, text, stamp="", **kwargs):
    return dict(
        speaker=speaker.strip(),
        role="unknown",
        text=text.strip(),
        stamp=stamp,
        **{"flags": [], **kwargs},
    )


def normalize(rows):
    if not rows:
        raise SourceError("No usable speech or messages. Check the source and try a clearer file.")
    if (
        len(rows) > 500
        or sum(len(t["text"]) for t in rows) > 80000
        or any(len(t["text"]) > 6000 for t in rows)
    ):
        raise SourceError("Split this file into ≤500 turns, ≤80,000 characters and ≤6,000 per turn.")
    for i, t in enumerate(rows, 1):
        t["id"] = f"t{i}"
        t["original"] = t["text"]
        t["original_speaker"] = t["speaker"]
        if MEDIA.search(t["text"]):
            t["flags"].append("Missing media")
        if UNCERTAIN.search(t["text"]):
            t["flags"].append("Unclear text")
    return rows


def parse(data, meet=False):
    try:
        text = data.decode("utf-8-sig")
    except UnicodeError:
        raise SourceError("Save as UTF-8 text and retry.") from None
    rows = []
    notices = 0
    active = None
    for line in text.splitlines():
        line = line.strip("\u200e\u200f\ufeff ").replace("\u202f", " ")
        if not line:
            continue
        if meet:
            match = MEET.match(line)
            if match:
                stamp, speaker, body = match.groups()
                active = turn(speaker, body, stamp or "", flags=[] if stamp else ["Missing time"])
                rows.append(active)
                continue
        elif match := CHAT.match(line):
            stamp, body = match.groups()
            named = re.match(r"([^:]{1,100}):\s*(.+)", body)
            if named and not body.lower().startswith(("messages and calls are", "security code")):
                active = turn(*named.groups(), stamp.strip())
                rows.append(active)
            else:
                notices += 1
                active = None
            continue
        if active:
            active["text"] += "\n" + line
        else:
            notices += 1
    if not rows:
        raise SourceError(
            "Use one line per speaker, like [00:05] Name: message."
            if meet
            else "No WhatsApp messages found. Use a dated chat export, like 31/01/26, 10:30 - Name: message."
        )
    return normalize(rows), ([f"{notices} system or unmatched lines excluded."] if notices else [])


class Bubble(Strict):
    text: str
    position: Literal["left", "right", "unknown"]
    timestamp: str
    top: int
    bottom: int
    uncertainty: str


class Page(Strict):
    messages: list[Bubble]
    limitations: str


def local_ocr(im):
    import tesserocr

    lang = os.getenv("TESSDATA_PREFIX") or ".local/tessdata"
    result = []
    with tesserocr.PyTessBaseAPI(path=lang, lang="eng+hin", psm=tesserocr.PSM.SPARSE_TEXT) as api:
        api.SetImage(im)
        for _, box, _, _ in api.GetComponentImages(tesserocr.RIL.TEXTLINE, True):
            x, y, w, h = box["x"], box["y"], box["w"], box["h"]
            api.SetRectangle(
                max(x - 8, 0),
                max(y - 7, 0),
                min(w + 16, im.width - max(x - 8, 0)),
                min(h + 14, im.height - max(y - 7, 0)),
            )
            text = api.GetUTF8Text().strip()
            if not text:
                continue
            if re.fullmatch(r"\d{1,2}:\d\d(\s*[ap]m)?[,\.]*", text, re.I) and result:
                result[-1].timestamp = text.rstrip(",.")
                continue
            result.append(
                Bubble(
                    text=text,
                    position="right" if x + w / 2 > im.width * 0.53 else "left",
                    timestamp="",
                    top=int(y * 1000 / im.height),
                    bottom=int((y + h) * 1000 / im.height),
                    uncertainty="Check OCR and speaker"
                    if api.MeanTextConf() < 80
                    else "Confirm speaker",
                )
            )
    return Page(
        messages=result,
        limitations="Local OCR reads individual lines. Check bubble boundaries, names and order.",
    )


def merge(rows, part):
    def key(t):
        return (t["speaker"], t["stamp"], t["text"])

    for n in range(min(len(rows), len(part)), 1, -1):
        shared = list(map(key, part[:n]))
        if len(set(shared)) > 1 and all(k[1] for k in shared) and shared == list(map(key, rows[-n:])):
            for a, b in zip(rows[-n:], part[:n]):
                a.setdefault("also", []).append(b["image"])
            return rows + part[n:], n
    return rows + part, 0


def screenshots(files, meter):
    rows = []
    warnings = ["Only visible excerpts are available. Confirm upload order and speaker sides."]
    for index, raw in enumerate(files):
        im = ImageOps.exif_transpose(Image.open(BytesIO(raw))).convert("RGB")
        im.thumbnail((1568, 1568))
        if enabled():
            buf = BytesIO()
            im.save(buf, "JPEG", quality=92)
            page = claude(
                Page,
                "Extract visible WhatsApp messages verbatim in visual order, including Hinglish and Hindi. Ignore headers/system lines. Preserve repetitions. Never complete fragments. Set timestamp to visible string or empty. Set top/bottom vertical positions in thousandths of image height. Note blur, crop, ambiguity in uncertainty and limitations, otherwise empty strings.",
                [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": "image/jpeg",
                            "data": base64.b64encode(buf.getvalue()).decode(),
                        },
                    }
                ],
                meter,
            )
        else:
            page = local_ocr(im)
        if page.limitations:
            warnings.append(f"Image {index + 1} · {page.limitations}")
        part = []
        for msg in page.messages:
            if not msg.text:
                continue
            flags = [msg.uncertainty] if msg.uncertainty else []
            if not msg.timestamp:
                flags.append("Missing time")
            part.append(
                turn(
                    msg.position.title(),
                    msg.text,
                    msg.timestamp,
                    image=index,
                    region=[msg.top, msg.bottom] if 0 <= msg.top < msg.bottom <= 1000 else [0, 1000],
                    flags=flags,
                )
            )
        if not part:
            warnings.append(f"No readable messages on image {index + 1}.")
        rows, n = merge(rows, part)
        if n:
            warnings.append(f"Image {index + 1} · {n} matching messages merged across adjacent images.")
    return normalize(rows), warnings


def ffmpeg(*args):
    try:
        subprocess.run(
            [
                imageio_ffmpeg.get_ffmpeg_exe(),
                "-loglevel",
                "error",
                "-nostdin",
                "-y",
                "-protocol_whitelist",
                "file,pipe",
                *args,
            ],
            check=True,
            timeout=125,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except (subprocess.SubprocessError, OSError):
        raise SourceError(
            "Could not decode audio. Check for a valid audio track and try again."
        ) from None


def decode(raw, ext, directory):
    path = directory / ("upload." + ext)
    path.write_bytes(raw)
    wav = directory / "speech.wav"
    ffmpeg(
        "-f",
        {"m4a": "mov", "mp4": "mov"}.get(ext, ext),
        "-i",
        str(path),
        "-t",
        "1801",
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        str(wav),
    )
    with wave.open(str(wav)) as w:
        seconds = w.getnframes() / w.getframerate()
    if seconds > 1800:
        raise SourceError("Recording exceeds 30 minutes. Split it and upload again.")
    if seconds < 0.4:
        raise SourceError("No audible session. Check recording length.")
    mp3 = directory / "listen.mp3"
    ffmpeg("-i", str(wav), "-b:a", "64k", str(mp3))
    return wav, seconds, mp3.read_bytes()


def stamp(start):
    return f"{int(start) // 60:02}:{int(start) % 60:02}"


def deepgram(wav, key, meter, seconds):
    for attempt in range(2):
        try:
            res = httpx.post(
                "https://api.deepgram.com/v1/listen",
                params=dict(
                    model=os.getenv("DEEPGRAM_MODEL", "nova-3"),
                    language="multi",
                    punctuate="true",
                    utterances="true",
                    diarize_model="latest",
                ),
                headers={"Authorization": "Token " + key, "Content-Type": "audio/wav"},
                content=wav.read_bytes(),
                timeout=180,
            )
            res.raise_for_status()
            meter["usd"] += seconds / 60 * 0.0078
            segments = res.json()["results"]["utterances"]
            break
        except (httpx.HTTPError, ValueError, KeyError):
            if attempt:
                raise SourceError(
                    "Transcription failed. Check Deepgram credentials and retry."
                ) from None
            time.sleep(1)
    rows = []
    end = 0
    for s in segments:
        flags = []
        if s["start"] < end:
            flags.append("Possible overlap")
        end = s["end"]
        if s["confidence"] < 0.8:
            flags.append("Low confidence")
        if any(w.get("speaker_confidence", 1) < 0.7 for w in s["words"]):
            flags.append("Check speaker")
        label = "Unknown" if s.get("speaker") is None else f"Speaker {s['speaker'] + 1}"
        rows.append(
            turn(label, s["transcript"], stamp(s["start"]), start=s["start"], end=end, flags=flags)
        )
    return rows


def diarize(samples):
    """Anonymous voice clusters only. No embedding or voiceprint is persisted."""
    import sherpa_onnx as so

    config = so.OfflineSpeakerDiarizationConfig(
        segmentation=so.OfflineSpeakerSegmentationModelConfig(
            pyannote=so.OfflineSpeakerSegmentationPyannoteModelConfig(
                model=".local/segments.onnx", window_shift_ratio=0.25
            )
        ),
        embedding=so.SpeakerEmbeddingExtractorConfig(model=".local/speakers.onnx"),
        clustering=so.FastClusteringConfig(num_clusters=-1, threshold=0.49),
        min_duration_on=0.3,
        min_duration_off=0.38,
    )
    if not config.validate():
        return []
    return so.OfflineSpeakerDiarization(config).process(samples).sort_by_start_time()


def match_voice(spans, start, end):
    overlap = {}
    for span in spans:
        duration = min(end, span.end) - max(start, span.start)
        if duration > 0:
            overlap[span.speaker] = overlap.get(span.speaker, 0) + duration
    if not overlap:
        return "Unknown", ["Check speaker"]
    best = max(overlap, key=overlap.get)
    flags = ["Possible overlap"] if len(overlap) > 1 else []
    if overlap[best] < 0.4 * (end - start):
        flags.append("Check speaker")
    return f"Speaker {best + 1}", flags


def recording(raw, ext, meter, store_audio):
    with TemporaryDirectory() as folder:
        wav, seconds, mp3 = decode(raw, ext, Path(folder))
        store_audio(mp3)
        meter["audio_seconds"] += round(seconds, 2)
        key = os.getenv("DEEPGRAM_API_KEY")
        if key:
            meter["asr"] = "Deepgram Nova-3"
            rows = deepgram(wav, key, meter, seconds)
            warnings = [
                "Check speaker labels, overlapping voices, dates and quantities against the audio."
            ]
        else:
            from faster_whisper import WhisperModel

            meter["asr"] = "Local multilingual ASR"
            model = WhisperModel(
                os.getenv("WHISPER_MODEL") or ".local/whisper",
                device="cpu",
                compute_type="int8",
                cpu_threads=2,
                local_files_only=True,
            )
            import numpy as np

            with wave.open(str(wav)) as source:
                pcm = (
                    np.frombuffer(source.readframes(source.getnframes()), np.int16).astype(np.float32)
                    / 32768
                )
            segments, _ = model.transcribe(
                pcm,
                beam_size=3,
                vad_filter=True,
                condition_on_previous_text=False,
                vad_parameters={"min_silence_duration_ms": 400},
            )
            rows = []
            for seg in segments:
                flags = []
                if seg.avg_logprob < -0.65 or seg.no_speech_prob > 0.4:
                    flags.append("Low confidence")
                if seg.text.strip():
                    rows.append(
                        turn(
                            "Unknown",
                            seg.text,
                            stamp(seg.start),
                            start=seg.start,
                            end=seg.end,
                            flags=flags,
                        )
                    )
            del model, segments
            spans = diarize(pcm) if rows else []
            voices = {}
            for row in rows:
                row["speaker"], extra = match_voice(spans, row["start"], row["end"])
                if row["speaker"] != "Unknown":
                    row["speaker"] = voices.setdefault(row["speaker"], "Speaker " + str(len(voices) + 1))
                row["flags"].extend(extra)
            warnings = (
                [
                    "Local speech model · voice clusters are provisional. Check names, numbers and overlapping or merged speech."
                ]
                if spans
                else ["No distinct speakers detected. Assign roles manually."]
            )
        for t in rows:
            if re.search(r"\d|carats?|carrots?|ratti|grams?|कैरेट|रत्ती", t["text"], re.I):
                t["flags"].append("Verify amount")
        return normalize(rows), warnings
