"""Staff authentication services (Staff/Admin access only)."""

from pathlib import Path
from typing import Any

from werkzeug.security import check_password_hash

from backend.database.connection import db_session
from backend.database.queries import fetch_staff_by_username
from backend.validation.input_validation import AuthError, ValidationError


def authenticate_staff(
    username: object,
    password: object,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Verify staff username and password against SQLite StaffUsers."""
    if not isinstance(username, str) or not username.strip():
        raise ValidationError("Staff username is required.")
    if not isinstance(password, str) or not password:
        raise ValidationError("Password is required.")

    with db_session(db_path) as conn:
        user = fetch_staff_by_username(conn, username.strip())
        if not user or not check_password_hash(user["password_hash"], password):
            raise AuthError("Invalid staff username or password.")
        return {
            "id": user["id"],
            "username": user["username"],
            "full_name": user["full_name"],
        }
