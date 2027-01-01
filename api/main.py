from __future__ import annotations

import hashlib
import logging
import os
import re
import secrets
import time
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Lock, Semaphore
from typing import Annotated, Literal

from dotenv import load_dotenv
from fastapi import BackgroundTasks, Depends, FastAPI, Form, HTTPException, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import Field
from sqlalchemy import select

load_dotenv(encoding="utf-8-sig")
from . import demo, ingest, store
from .evaluate import RUBRIC, draft_for, evaluate, render
from .providers import SourceError, Strict, enabled

KEY = (os.getenv("WORKSPACE_KEY") or "").strip()
ORIGIN = os.getenv("WEB_ORIGIN", "http://localhost:3000")
slots = Semaphore(1)
seed_lock = Lock()
logger = logging.getLogger("uvicorn.error")
burst_lock = Lock()
recent_work: deque[float] = deque()


def allow_work(space: str, units: int = 1):
    """Bound automation bursts on the single public worker, including fresh browser IDs."""
    if space == "private":
        return
    now = time.monotonic()
    with burst_lock:
        while recent_work and recent_work[0] <= now - 60:
            recent_work.popleft()
        if len(recent_work) + units > 60:
            raise HTTPException(429, "Analysis is busy. Please try again in a minute.")
        recent_work.extend([now] * units)


@asynccontextmanager
async def lifespan(app):
    if os.getenv("RAILWAY_ENVIRONMENT") and (len(KEY) < 20 or not os.getenv("DATABASE_URL")):
        raise RuntimeError("Configure a private key and PostgreSQL before deploying.")
    store.meta.create_all(store.engine)
    with store.engine.connect() as conn:
        pending = conn.execute(select(store.cases.c.space, store.cases.c.document)).all()
    for space, c in pending:
        if c["status"] == "processing":
            c.update(status="failed", error="Interrupted during processing. Retry this case.")
            store.save(space, c)
    try:
        yield
    finally:
        store.engine.dispose()


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGIN.split(","),
    allow_methods=["GET", "POST", "DELETE", "PATCH"],
    allow_headers=["Authorization", "Content-Type", "X-Demo"],
)


@app.middleware("http")
async def limits(request: Request, call_next):
    if request.method == "POST" and request.url.path == "/cases":
        size = request.headers.get("content-length", "")
        if not size.isdigit() or int(size) > 101 * ingest.MB:
            return JSONResponse(
                {"detail": "Use a recording up to 100 MB or up to 40 MB of images."}, 413
            )
    result = await call_next(request)
    result.headers["Cache-Control"] = "private, no-store"
    result.headers["X-Content-Type-Options"] = "nosniff"
    return result


@app.exception_handler(SourceError)
async def explain(request, err):
    return JSONResponse({"detail": str(err)}, 422)


@app.exception_handler(RequestValidationError)
async def invalid(request, err):
    return JSONResponse({"detail": "Check the file, field lengths and required selections."}, 422)


def scope(request: Request):
    auth = request.headers.get("authorization", "")
    if auth:
        if not KEY or not secrets.compare_digest(auth.encode(), ("Bearer " + KEY).encode()):
            raise HTTPException(401, "Invalid owner credential.")
        return "private"
    sandbox = request.headers.get("x-demo", "")
    if (
        not KEY
        and not sandbox
        and request.client
        and request.client.host in ["127.0.0.1", "::1", "localhost", "testclient"]
    ):
        return "private"
    if not re.fullmatch("[0-9a-f]{32}", sandbox):
        raise HTTPException(401, "Reload the app to start a browser workspace.")
    return "demo-" + hashlib.sha256(sandbox.encode()).hexdigest()


Space = Annotated[str, Depends(scope)]


@app.get("/health")
def health():
    return {"status": "ok"}


def summary(c):
    report = c["report"] or {}
    return {
        **{
            k: c[k]
            for k in [
                "id",
                "title",
                "channel",
                "kind",
                "partial",
                "status",
                "action",
                "owner",
                "member",
                "created",
                "updated",
                "version",
            ]
        },
        "sample": c["sample"] or c.get("synthetic", False),
        "findings": [
            {k: f[k] for k in ["category", "title", "severity", "resolved"]}
            for f in report.get("findings", [])
        ],
        "score": report.get("score"),
        "coverage": report.get("coverage"),
        "topics": report.get("topics", []),
        "draft": c["draft"]["state"] if c["draft"] else None,
    }


@app.get("/cases")
def index(space: Space):
    with seed_lock:
        cases = store.all_cases(space)
        if not cases and os.getenv("SEED_DEMOS", "1") == "1":
            for c in demo.examples():
                store.add(space, c)
            cases = store.all_cases(space)
        # Upgrade unchanged demo previews without overwriting a user's edits or approvals.
        for case in cases:
            if demo.attach_report(case):
                try:
                    store.save(space, case)
                except HTTPException as err:
                    if err.status_code != 409:
                        raise
                    cases = store.all_cases(space)
                    break
    return dict(
        cases=[summary(c) for c in cases],
        private=space == "private",
        locked=False,
        claude=enabled(),
        deepgram=bool(os.getenv("DEEPGRAM_API_KEY")),
        rubric=RUBRIC,
    )


def process(space, cid, step):
    with slots:
        c = store.read(space, cid)
        if c["status"] != "processing":
            return
        start = time.monotonic()
        c["usage"]["runs"] += 1
        try:
            if step == "source":
                files = [store.media(space, cid, str(i)) for i in range(len(c["files"]))]
                if c["source"] == "images":
                    c["turns"], c["warnings"] = ingest.screenshots(files, c["usage"])
                else:
                    c["turns"], c["warnings"] = ingest.recording(
                        files[0], c["files"][0], c["usage"], lambda data: store.audio(space, cid, data)
                    )
                c["status"] = "review"
                store.event(c, "Ready for source review")
            else:
                report = evaluate(c)
                if c["channel"] != "whatsapp":
                    c["draft"] = draft_for(report)
                c.update(report=report, status="ready")
                store.event(c, "Report generated")
        except Exception as exc:
            logger.warning("step=%s failure=%s", step, type(exc).__name__)
            c.update(
                status="failed",
                error=str(exc)
                if isinstance(exc, SourceError)
                else "Processing failed. Check service configuration and retry.",
                retry=step,
            )
            store.event(c, "Processing failed")
        duration = round(time.monotonic() - start, 2)
        c["usage"]["seconds"] += duration
        logger.info("step=%s status=%s seconds=%.2f", step, c["status"], duration)
        store.save(space, c)


@app.post("/cases")
def upload(
    space: Space,
    background: BackgroundTasks,
    files: list[UploadFile],
    title: Annotated[str, Form(min_length=1, max_length=100)],
    channel: Annotated[Literal["whatsapp", "meet", "recording"], Form()],
    kind: Annotated[Literal["support", "sales", "consultation"], Form()],
    consent: Annotated[bool, Form()],
    partial: Annotated[bool, Form()] = False,
    synthetic: Annotated[bool, Form()] = False,
):
    if not consent or not title.strip():
        raise SourceError("Confirm authorization and enter a case title.")
    if not 1 <= len(files) <= 20:
        raise SourceError("Use one file or up to 20 images.")
    allow_work(space, len(files))
    binaries = []
    extensions = []
    formats = set()
    total = 0
    for file in files:
        ext = Path(file.filename or "").suffix[1:].lower()
        raw = file.file.read(100 * ingest.MB + 1)
        formats.add(ingest.validate(ext, file.content_type, channel, raw))
        total += len(raw)
        if "images" in formats and total > 40 * ingest.MB:
            raise SourceError("Use up to 40 MB of images.")
        if raw in binaries:
            raise SourceError("Duplicate file. Select each screenshot once.")
        binaries.append(raw)
        extensions.append(ext)
    if len(formats) != 1 or ("images" not in formats and len(files) > 1):
        raise SourceError("Use one export, one call or a group of screenshots.")
    source = formats.pop()
    c = store.new_case(
        title.strip(), channel, kind, source, partial or source == "images", synthetic=synthetic
    )
    c["files"] = extensions
    digest = hashlib.sha256(f"{channel}:{kind}".encode())
    for raw in binaries:
        digest.update(hashlib.sha256(raw).digest())
    c["id"] = digest.hexdigest()[:32]
    if source == "text":
        c["turns"], c["warnings"] = ingest.parse(binaries[0], channel == "meet")
        c["status"] = "review"
    if not store.add(space, c, binaries):
        return {**store.read(space, c["id"]), "duplicate": True}
    if source != "text":
        background.add_task(process, space, c["id"], "source")
    return c


@app.get("/cases/{cid}")
def detail(cid: str, space: Space):
    return store.read(space, cid)


@app.get("/cases/{cid}/media/{key}")
def media(cid: str, key: str, space: Space):
    c = store.read(space, cid)
    if key == "audio" and c["source"] == "audio":
        body = (
            (Path(__file__).parent / "demo/consultation.mp3").read_bytes()
            if c["sample"]
            else store.media(space, cid, key)
        )
        return Response(body, media_type="audio/mpeg")
    if key.isdigit() and int(key) < len(c["files"]) and c["source"] in ["images", "text"]:
        typ = {"png": "image/png", "txt": "text/plain"}.get(c["files"][int(key)], "image/jpeg")
        return Response(store.media(space, cid, key), media_type=typ)
    raise HTTPException(404, "No matching media.")


class Edit(Strict):
    id: str
    text: str = Field(min_length=1, max_length=6000)
    role: Literal["unknown", "customer", "team"]
    speaker: str = Field(min_length=1, max_length=100)
    checked: bool = False


class Change(Strict):
    revision: int
    op: Literal["source", "evaluate", "retry", "follow", "finding", "edit", "approve"]
    turns: list[Edit] | None = Field(default=None, max_length=500)
    member: str = Field(default="", max_length=64)
    partial: bool = False
    owner: str = Field(default="", max_length=64)
    note: str = Field(default="", max_length=1200)
    action: Literal["open", "waiting", "resolved"] = "open"
    index: int = 0
    selected: list[str] = Field(default_factory=list, max_length=500)
    greeting: Literal["Hello", "Namaste", "Hi"] = "Namaste"


def archive_version(c):
    c["archive"].insert(
        0, {k: c[k] for k in ["version", "report", "draft", "turns", "member", "partial"]}
    )
    c["version"] += 1


def correct(c, p):
    current = {t["id"]: t for t in c["turns"]}
    if (
        not current
        or not p.turns
        or len(p.turns) != len(current)
        or set(current) != {t.id for t in p.turns}
    ):
        raise SourceError("Source IDs must match. Refresh and retry.")
    if sum(len(t.text) for t in p.turns) > 80000:
        raise SourceError("Use up to 80,000 characters.")
    turns = []
    for t in p.turns:
        old = current[t.id]
        flags = [] if t.checked else old["flags"]
        turns.append({**old, **t.model_dump(exclude={"checked"}), "flags": flags})
    if p.member and not any(t.role == "team" for t in p.turns):
        raise SourceError("Mark at least one team turn to confirm a team member.")
    if turns == c["turns"] and p.member == c["member"] and p.partial == c["partial"]:
        return False
    archive_version(c)
    c.update(
        turns=turns,
        member=p.member,
        partial=p.partial,
        status="review",
        report=None,
        draft=None,
        error="",
        action="open",
    )
    store.event(
        c,
        "Source saved · previous report and approval retired"
        if c["archive"][0]["report"]
        else "Source saved",
    )
    return True


@app.patch("/cases/{cid}")
def change(cid: str, space: Space, p: Change, background: BackgroundTasks):
    c = store.read(space, cid)
    if c["sample"] and (c["revision"] >= 100 or sum(len(t.text) for t in p.turns or []) > 4000):
        raise SourceError(
            "Practice case limit reached. Start a new session in a private tab or upload a separate case."
        )
    if c["revision"] != p.revision or c["status"] == "processing":
        raise HTTPException(409, "Case changed. Reload before editing.")
    if p.op == "source":
        if not correct(c, p):
            return c
    elif p.op in ("evaluate", "retry"):
        if p.op == "evaluate" and (c["status"] != "review" or not c["turns"]):
            raise SourceError("Review the source first.")
        if p.op == "evaluate" and p.turns is not None:
            correct(c, p)
        if p.op == "retry" and c["status"] != "failed":
            raise SourceError("Nothing to retry.")
        step = c["retry"] if p.op == "retry" else "report"
        allow_work(space, len(c["files"]) if step == "source" else 1)
        c.update(status="processing", error="")
        store.event(c, "Retry started" if p.op == "retry" else "Source confirmed · evaluating")
        background.add_task(process, space, cid, step)
    elif p.op == "follow":
        c.update(action=p.action, owner=p.owner, note=p.note)
        store.event(
            c,
            "Case "
            + p.action
            + (" · " + p.owner if p.owner else "")
            + (" · " + p.note if p.note else ""),
        )
    elif p.op == "finding":
        if not c["report"] or not 0 <= p.index < len(c["report"]["findings"]):
            raise SourceError("Finding unavailable.")
        f = c["report"]["findings"][p.index]
        f["resolved"] = not f["resolved"]
        if not f["resolved"]:
            c["action"] = "open"
        store.event(c, ("Resolved" if f["resolved"] else "Reopened") + " · " + f["title"])
    else:
        d = c["draft"]
        if not d or d["version"] != c["version"]:
            raise SourceError("A current draft is required.")
        if p.op == "edit":
            if d["selected"] == p.selected and d["greeting"] == p.greeting:
                return c
            if d["state"] == "approved":
                d["state"] = "needs re-approval"
            d.update(selected=p.selected, greeting=p.greeting)
            render(d, "email")
            store.event(c, "Customer draft edited")
        else:
            if not set(d["selected"]) - {"clarify"}:
                raise SourceError("Select at least one supported excerpt.")
            d.update(state="approved")
            store.event(c, "Current draft approved")
    return store.save(space, c)


@app.get("/cases/{cid}/copy/{channel}")
def export(cid: str, channel: Literal["email", "whatsapp"], revision: int, space: Space):
    c = store.read(space, cid)
    d = c["draft"]
    if c["revision"] != revision or not d or d["state"] != "approved" or d["version"] != c["version"]:
        raise HTTPException(409, "Only the current approved version can be copied.")
    return {"text": render(d, channel)}


@app.delete("/cases/{cid}")
def discard(cid: str, space: Space):
    c = store.read(space, cid)
    if c["status"] == "processing":
        raise SourceError("Wait for processing to finish.")
    store.remove(space, cid)
    return {"deleted": True}
