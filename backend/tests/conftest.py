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
def client(seeded_db: Path):
    """Flask test client bound to the isolated seeded database."""
    app = create_app(db_path=seeded_db)
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client
