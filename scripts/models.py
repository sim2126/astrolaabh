"""Fetch only public, non-executable model files. No API credentials required."""

import sys
import tarfile
from pathlib import Path
from urllib.request import urlretrieve


def fetch(url, path):
    path = Path(path)
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(".part")
        print("Downloading", path, flush=True)
        urlretrieve(url, tmp)
        tmp.replace(path)


if "--system-tessdata" not in sys.argv:
    for lang in ["eng", "hin"]:
        name = lang + ".traineddata"
        fetch(
            "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/" + name,
            ".local/tessdata/" + name,
        )
for name in ["config.json", "tokenizer.json", "vocabulary.txt", "model.bin"]:
    fetch(
        "https://huggingface.co/Systran/faster-whisper-base/resolve/main/" + name + "?download=true",
        ".local/whisper/" + name,
    )
base = "https://github.com/k2-fsa/sherpa-onnx/releases/download/"
fetch(
    base + "speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2",
    ".local/segmentation.tar.bz2",
)
with tarfile.open(".local/segmentation.tar.bz2") as archive:
    with archive.extractfile("sherpa-onnx-pyannote-segmentation-3-0/model.onnx") as weights:
        Path(".local/segments.onnx").write_bytes(weights.read())
fetch(
    base + "speaker-recongition-models/3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx",
    ".local/speakers.onnx",
)
