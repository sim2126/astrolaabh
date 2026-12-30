FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.11.6 /uv /bin/uv
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libtesseract5 tesseract-ocr-eng tesseract-ocr-hin ca-certificates && rm -rf /var/lib/apt/lists/*
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY scripts/models.py scripts/
RUN python scripts/models.py --system-tessdata
ENV TESSDATA_PREFIX=/usr/share/tesseract-ocr/5/tessdata WHISPER_MODEL=.local/whisper PYTHONUNBUFFERED=1
COPY api ./api
USER 10001
CMD [".venv/bin/uvicorn","api.main:app","--host","0.0.0.0","--port","8000","--no-access-log"]
