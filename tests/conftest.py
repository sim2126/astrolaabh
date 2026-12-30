import os
import tempfile

import pytest

workspace = tempfile.TemporaryDirectory()
os.environ.update(
    DATA_DIR=workspace.name,
    DATABASE_URL="",
    ANTHROPIC_API_KEY="",
    DEEPGRAM_API_KEY="",
    WORKSPACE_KEY="",
    SEED_DEMOS="0",
)
from fastapi.testclient import TestClient

from api.main import app


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
