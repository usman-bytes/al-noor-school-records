"""SQLite connection and schema initialization helpers."""

from contextlib import contextmanager
from pathlib import Path
import sqlite3
from typing import Iterator

from backend.config import SCHEMA_PATH, get_database_path


def get_connection(db_path: Path | str | None = None) -> sqlite3.Connection:
    """Open a SQLite connection with Row factory and foreign-key enforcement."""
    resolved = Path(db_path) if db_path is not None else get_database_path()
    resolved.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(resolved))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session(db_path: Path | str | None = None) -> Iterator[sqlite3.Connection]:
    """Provide a transactional SQLite connection context."""
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path | str | None = None) -> Path:
    """Create database tables from schema.sql if they do not exist."""
    resolved = Path(db_path) if db_path is not None else get_database_path()
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    with db_session(resolved) as conn:
        conn.executescript(schema_sql)
    return resolved
