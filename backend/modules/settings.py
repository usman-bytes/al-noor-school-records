"""Settings module for configurable custom fields and staff password updates."""

from pathlib import Path
import sqlite3
from typing import Any

from werkzeug.security import check_password_hash, generate_password_hash

from backend.database.connection import db_session
from backend.database.queries import (
    delete_custom_field,
    fetch_custom_fields,
    fetch_staff_by_username,
    insert_custom_field,
    update_staff_password_hash,
)
from backend.validation.input_validation import (
    AuthError,
    ConflictError,
    NotFoundError,
    validate_custom_field_definition,
    validate_password_change,
)


def list_custom_fields(db_path: Path | str | None = None) -> list[dict[str, Any]]:
    """Return all configured custom student fields."""
    with db_session(db_path) as conn:
        return fetch_custom_fields(conn)


def create_custom_field(
    field_label: object,
    field_type: object = "text",
    is_required: object = False,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Validate and add a new custom student field in SQLite."""
    slug, label_clean, type_clean, req_flag = validate_custom_field_definition(
        field_label=field_label,
        field_type=field_type,
        is_required=is_required,
    )
    with db_session(db_path) as conn:
        try:
            return insert_custom_field(conn, slug, label_clean, type_clean, req_flag)
        except sqlite3.IntegrityError as exc:
            raise ConflictError(
                f"A custom field named '{label_clean}' already exists."
            ) from exc


def remove_custom_field(field_id: int, db_path: Path | str | None = None) -> None:
    """Remove a custom field definition by ID."""
    with db_session(db_path) as conn:
        deleted = delete_custom_field(conn, field_id)
        if not deleted:
            raise NotFoundError("Custom field not found.")


def change_staff_password(
    username: str,
    current_password: object,
    new_password: object,
    confirm_password: object,
    db_path: Path | str | None = None,
) -> dict[str, str]:
    """Verify current password and persist new staff admin password hash."""
    curr_pw, new_pw = validate_password_change(
        current_password=current_password,
        new_password=new_password,
        confirm_password=confirm_password,
    )
    with db_session(db_path) as conn:
        user = fetch_staff_by_username(conn, username)
        if not user:
            raise NotFoundError("Staff account not found.")
        if not check_password_hash(user["password_hash"], curr_pw):
            raise AuthError("Current password is incorrect.")
        update_staff_password_hash(conn, user["id"], generate_password_hash(new_pw))
        return {"message": "Staff admin password updated successfully."}
