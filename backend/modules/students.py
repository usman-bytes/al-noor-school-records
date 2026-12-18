"""Student lookup and listing services."""

from pathlib import Path
from typing import Any

from backend.calculations.attendance_calculator import summarize_attendance_records
from backend.calculations.fee_calculator import summarize_fee_records
from backend.database.connection import db_session
from backend.database.queries import (
    fetch_attendance_for_student,
    fetch_distinct_classes,
    fetch_fees_for_student,
    fetch_student_by_roll,
    fetch_students,
)
from backend.validation.input_validation import NotFoundError, validate_roll_number

STUDENT_NOT_FOUND_MSG = (
    "Student record not found. Please check the roll number and try again."
)


def list_students(
    search: str = "",
    class_name: str = "",
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """List students with per-student fee and attendance summaries."""
    with db_session(db_path) as conn:
        students = fetch_students(conn, search=search, class_name=class_name)
        classes = fetch_distinct_classes(conn)
        enriched: list[dict[str, Any]] = []
        for student in students:
            fees = fetch_fees_for_student(conn, student["id"])
            attendance = fetch_attendance_for_student(conn, student["id"])
            fee_summary = summarize_fee_records(fees)
            att_summary = summarize_attendance_records(attendance)
            enriched.append(
                {
                    **student,
                    "total_assigned_fees": fee_summary["total_assigned"],
                    "total_paid_fees": fee_summary["total_paid"],
                    "outstanding_fees": fee_summary["total_unpaid"],
                    "attendance_percentage": att_summary["attendance_percentage"],
                    "present_days": att_summary["present_days"],
                    "total_recorded_days": att_summary["total_recorded_days"],
                }
            )
        return {
            "students": enriched,
            "count": len(enriched),
            "classes": classes,
        }


def get_student_profile_by_roll(
    roll_number: str,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Validate roll number and return full student record with fees and attendance."""
    normalized_roll = validate_roll_number(roll_number)
    with db_session(db_path) as conn:
        student = fetch_student_by_roll(conn, normalized_roll)
        if not student:
            raise NotFoundError(STUDENT_NOT_FOUND_MSG)
        fees = fetch_fees_for_student(conn, student["id"])
        attendance = fetch_attendance_for_student(conn, student["id"])
        fee_summary = summarize_fee_records(fees)
        att_summary = summarize_attendance_records(attendance)
        return {
            "student": student,
            "fees": fees,
            "fee_summary": fee_summary,
            "attendance_summary": att_summary,
            "attendance_records": attendance,
        }
