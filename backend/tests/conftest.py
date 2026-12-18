"""Shared pytest fixtures using an isolated temporary SQLite database."""

from pathlib import Path
import pytest

from backend.api.index import create_app
from backend.database.seed import seed_database


@pytest.fixture()
def seeded_db(tmp_path: Path) -> Path:
    """Create a fresh SQLite database seeded with the 50 dummy student records."""
    db_file = tmp_path / "test_school.db"
    seed_database(db_file, reset=True)
    return db_file


@pytest.fixture()
def app_instance(seeded_db: Path):
    """Create a single Flask app bound to the isolated seeded database."""
    app = create_app(db_path=seeded_db)
    app.config["TESTING"] = True
    return app


@pytest.fixture()
def client(app_instance):
    """Unauthenticated Flask test client (Parent Portal & public routes)."""
    return app_instance.test_client()


@pytest.fixture()
def staff_client(app_instance):
    """Authenticated Staff Admin Flask test client."""
    test_client = app_instance.test_client()
    res = test_client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "alnoor2026"},
    )
    assert res.status_code == 200
    return test_client
