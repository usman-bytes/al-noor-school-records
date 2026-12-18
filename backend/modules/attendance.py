"""Attendance recording, filtering, and class-wise percentage services."""

from pathlib import Path
import sqlite3
from typing import Any

from backend.calculations.attendance_calculator import (
    calculate_attendance_percentage,
    summarize_attendance_records,
)
from backend.database.connection import db_session
from backend.database.queries import (
    delete_attendance_record,
    fetch_attendance_by_id,
    fetch_attendance_records,
    fetch_class_attendance_aggregates,
    fetch_distinct_classes,
    fetch_student_by_roll,
    insert_attendance_record,
    update_attendance_record,
)
from backend.modules.students import STUDENT_NOT_FOUND_MSG
from backend.validation.input_validation import (
    ConflictError,
    NotFoundError,
    validate_attendance_date,
    validate_attendance_status,
    validate_roll_number,
)


def list_attendance(
    class_name: str = "",
    attendance_date: str = "",
    search: str = "",
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Return filtered attendance rows alongside class-wise attendance percentages."""
    if attendance_date:
        attendance_date = validate_attendance_date(attendance_date)

    with db_session(db_path) as conn:
        records = fetch_attendance_records(
            conn,
            class_name=class_name,
            attendance_date=attendance_date,
            search=search,
        )
        classes = fetch_distinct_classes(conn)
        dates_rows = conn.execute(
            "SELECT DISTINCT attendance_date FROM Attendance ORDER BY attendance_date DESC;"
        ).fetchall()
        available_dates = [r["attendance_date"] for r in dates_rows]
        overall = summarize_attendance_records(records)
        class_breakdown = get_class_attendance_breakdown(conn=conn)
        return {
            "records": records,
            "count": len(records),
            "summary": overall,
            "class_breakdown": class_breakdown,
            "classes": classes,
            "available_dates": available_dates,
        }


def get_class_attendance_breakdown(
    conn: sqlite3.Connection | None = None,
    db_path: Path | str | None = None,
) -> list[dict[str, Any]]:
    """Calculate attendance percentage per class strictly from recorded attendance rows."""
    if conn is not None:
        raw_rows = fetch_class_attendance_aggregates(conn)
    else:
        with db_session(db_path) as new_conn:
            raw_rows = fetch_class_attendance_aggregates(new_conn)

    results: list[dict[str, Any]] = []
    for row in raw_rows:
        present = int(row["present_days"] or 0)
        absent = int(row["absent_days"] or 0)
        total_recorded = int(row["total_recorded_days"] or 0)
        results.append(
            {
                "class_name": row["class_name"],
                "student_count": int(row["student_count"] or 0),
                "present_days": present,
                "absent_days": absent,
                "total_recorded_days": total_recorded,
                "attendance_percentage": calculate_attendance_percentage(
                    present, total_recorded
                ),
            }
        )
    return results


def record_attendance(
    roll_number: object,
    attendance_date: object,
    status: object,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Validate and insert one attendance record, preventing student/date duplicates."""
    normalized_roll = validate_roll_number(roll_number)
    valid_date = validate_attendance_date(attendance_date)
    valid_status = validate_attendance_status(status)

    with db_session(db_path) as conn:
        student = fetch_student_by_roll(conn, normalized_roll)
        if not student:
            raise NotFoundError(STUDENT_NOT_FOUND_MSG)
        try:
            created = insert_attendance_record(
                conn,
                student_id=student["id"],
                attendance_date=valid_date,
                status=valid_status,
            )
        except sqlite3.IntegrityError as exc:
            raise ConflictError(
                f"Attendance for {student['roll_number']} on {valid_date} is already recorded."
            ) from exc
        return created


def update_attendance(
    attendance_id: int,
    attendance_date: object,
    status: object,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Update an existing attendance record's date or Present/Absent status."""
    valid_date = validate_attendance_date(attendance_date)
    valid_status = validate_attendance_status(status)

    with db_session(db_path) as conn:
        existing = fetch_attendance_by_id(conn, attendance_id)
        if not existing:
            raise NotFoundError("Attendance record not found.")
        try:
            updated = update_attendance_record(
                conn,
                attendance_id=attendance_id,
                attendance_date=valid_date,
                status=valid_status,
            )
        except sqlite3.IntegrityError as exc:
            raise ConflictError(
                f"Attendance for {existing['roll_number']} on {valid_date} is already recorded."
            ) from exc
        return updated


def delete_attendance(
    attendance_id: int,
    db_path: Path | str | None = None,
) -> None:
    """Delete an attendance record by ID."""
    with db_session(db_path) as conn:
        deleted = delete_attendance_record(conn, attendance_id)
        if not deleted:
            raise NotFoundError("Attendance record not found.")
