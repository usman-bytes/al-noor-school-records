"""Configuration settings for Al-Noor Public School Records System."""

from pathlib import Path
import os

# Project root: .../al-noor-school-records
BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
FRONTEND_DIR = BASE_DIR / "frontend"
SCHEMA_PATH = BACKEND_DIR / "database" / "schema.sql"


def get_database_path() -> Path:
    """Resolve the SQLite database file path from environment or local baseline default."""
    env_path = os.environ.get("DATABASE_PATH", "").strip()
    if env_path:
        candidate = Path(env_path)
        return candidate if candidate.is_absolute() else (BASE_DIR / candidate)
    return DATA_DIR / "school.db"


class Config:
    """Flask application configuration."""

    APP_NAME = "Al-Noor Public School Records System"
    SHORT_NAME = "Al-Noor Records"
    DEBUG = os.environ.get("FLASK_DEBUG", "0") == "1"
    PORT = int(os.environ.get("PORT", "5000"))
    JSON_SORT_KEYS = False
    SECRET_KEY = os.environ.get("FLASK_SECRET_KEY", "al-noor-school-session-key-2026")
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
