"""Per-browser workspaces with scoped cases and private media, plus a separate owner space."""

import os
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import (
    JSON,
    Column,
    Integer,
    LargeBinary,
    MetaData,
    String,
    Table,
    create_engine,
    delete,
    insert,
    select,
    update,
)
from sqlalchemy.exc import IntegrityError

from .providers import usage

data = Path(os.getenv("DATA_DIR", ".data"))
url = os.getenv("DATABASE_URL") or f"sqlite:///{data}/cases.db"
if url.startswith("sqlite"):
    data.mkdir(exist_ok=True, parents=True)
engine = create_engine(url.replace("postgresql://", "postgresql+psycopg://", 1), pool_pre_ping=True)
meta = MetaData()
cases = Table(
    "cases",
    meta,
    Column("space", String, primary_key=True),
    Column("id", String, primary_key=True),
    Column("revision", Integer, nullable=False),
    Column("document", JSON, nullable=False),
)
objects = Table(
    "media",
    meta,
    Column("space", String, primary_key=True),
    Column("id", String, primary_key=True),
    Column("key", String, primary_key=True),
    Column("body", LargeBinary, nullable=False),
)


def now():
    return datetime.now(timezone.utc).isoformat()


def event(c, label):
    c["updated"] = now()
    c["history"].insert(0, dict(at=c["updated"], event=label, version=c["version"]))


def new_case(title, channel, kind, source, partial, **fields):
    c = dict(
        id=uuid4().hex,
        title=title,
        channel=channel,
        kind=kind,
        source=source,
        partial=partial,
        usage=usage(),
        version=1,
        revision=1,
        status="processing",
        action="open",
        owner="",
        note="",
        member="",
        report=None,
        error="",
        history=[],
        archive=[],
        turns=[],
        draft=None,
        created=now(),
        sample=False,
        warnings=[],
        files=[],
        **fields,
    )
    event(c, "Consent recorded · source uploaded")
    return c


def where(table, space, cid):
    return (table.c.space == space) & (table.c.id == cid)


def all_cases(space):
    with engine.connect() as con:
        return con.scalars(select(cases.c.document).where(cases.c.space == space)).all()


def read(space, cid):
    with engine.connect() as con:
        c = con.scalar(select(cases.c.document).where(where(cases, space, cid)))
    if c is None:
        raise HTTPException(404, "Case unavailable in this workspace.")
    return c


def save(space, c):
    revision = c["revision"]
    c["revision"] += 1
    with engine.begin() as con:
        match = where(cases, space, c["id"]) & (cases.c.revision == revision)
        if (
            con.execute(update(cases).where(match).values(revision=c["revision"], document=c)).rowcount
            != 1
        ):
            raise HTTPException(409, "This case has changed. Reload to get the latest version.")
    return c


def add(space, c, binaries=None):
    try:
        with engine.begin() as con:
            con.execute(
                insert(cases).values(space=space, id=c["id"], revision=c["revision"], document=c)
            )
            for i, body in enumerate(binaries or []):
                con.execute(insert(objects).values(space=space, id=c["id"], key=str(i), body=body))
    except IntegrityError:
        return False
    return True


def media(space, cid, key):
    with engine.connect() as con:
        body = con.scalar(
            select(objects.c.body).where(where(objects, space, cid) & (objects.c.key == key))
        )
    if body is None:
        raise HTTPException(404, "Source unavailable.")
    return body


def audio(space, cid, body):
    with engine.begin() as con:
        con.execute(delete(objects).where(where(objects, space, cid) & (objects.c.key == "audio")))
        con.execute(insert(objects).values(space=space, id=cid, key="audio", body=body))


def remove(space, cid):
    with engine.begin() as con:
        for t in [objects, cases]:
            con.execute(delete(t).where(where(t, space, cid)))
