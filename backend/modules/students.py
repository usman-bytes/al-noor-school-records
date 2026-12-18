"""Student lookup, listing, and creation services."""

from pathlib import Path
import sqlite3
from typing import Any

from backend.calculations.attendance_calculator import summarize_attendance_records
from backend.calculations.fee_calculator import derive_payment_status, summarize_fee_records
from backend.database.connection import db_session
from backend.database.queries import (
    fetch_attendance_for_student,
    fetch_custom_fields,
    fetch_custom_values_for_student,
    fetch_distinct_classes,
    fetch_fees_for_student,
    fetch_student_by_roll,
    fetch_students,
    insert_fee_record,
    insert_student,
    upsert_student_custom_value,
)
from backend.database.seed import FEE_BY_CLASS
from backend.validation.input_validation import (
    ConflictError,
    NotFoundError,
    ValidationError,
    validate_class_and_section,
    validate_fee_amounts,
    validate_optional_non_negative_number,
    validate_roll_number,
    validate_student_name,
)

STUDENT_NOT_FOUND_MSG = (
    "Student record not found. Please check the roll number and try again."
)


def list_students(
    search: str = "",
    class_name: str = "",
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """List students with per-student fee, attendance, and custom field summaries."""
    with db_session(db_path) as conn:
        students = fetch_students(conn, search=search, class_name=class_name)
        classes = fetch_distinct_classes(conn)
        custom_fields = fetch_custom_fields(conn)
        enriched: list[dict[str, Any]] = []
        for student in students:
            fees = fetch_fees_for_student(conn, student["id"])
            attendance = fetch_attendance_for_student(conn, student["id"])
            custom_values = fetch_custom_values_for_student(conn, student["id"])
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
                    "custom_fields": custom_values,
                }
            )
        return {
            "students": enriched,
            "count": len(enriched),
            "classes": classes,
            "custom_fields": custom_fields,
        }


def get_student_profile_by_roll(
    roll_number: str,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Validate roll number and return full student record with fees, attendance, and custom fields."""
    normalized_roll = validate_roll_number(roll_number)
    with db_session(db_path) as conn:
        student = fetch_student_by_roll(conn, normalized_roll)
        if not student:
            raise NotFoundError(STUDENT_NOT_FOUND_MSG)
        fees = fetch_fees_for_student(conn, student["id"])
        attendance = fetch_attendance_for_student(conn, student["id"])
        custom_values = fetch_custom_values_for_student(conn, student["id"])
        fee_summary = summarize_fee_records(fees)
        att_summary = summarize_attendance_records(attendance)
        return {
            "student": student,
            "fees": fees,
            "fee_summary": fee_summary,
            "attendance_summary": att_summary,
            "attendance_records": attendance,
            "custom_fields": custom_values,
        }


def create_student_record(
    roll_number: object,
    full_name: object,
    class_name: object,
    section: object = "A",
    monthly_fee: object = None,
    paid_amount: object = 0,
    fee_month: object = "November 2026",
    custom_values: dict[str, object] | None = None,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Create a new student in SQLite along with initial fee and custom field entries."""
    norm_roll = validate_roll_number(roll_number)
    clean_name = validate_student_name(full_name)
    clean_class, clean_section = validate_class_and_section(class_name, section)

    parsed_fee = validate_optional_non_negative_number(monthly_fee, "Monthly fee")
    assigned_fee = (
        parsed_fee if parsed_fee is not None else FEE_BY_CLASS.get(clean_class, 3000.0)
    )
    paid_init = 0.0 if (paid_amount is None or paid_amount == "") else paid_amount
    valid_fee, valid_paid = validate_fee_amounts(assigned_fee, paid_init)
    fee_status = derive_payment_status(valid_fee, valid_paid)
    clean_month = str(fee_month or "November 2026").strip() or "November 2026"

    provided_custom = custom_values if isinstance(custom_values, dict) else {}

    with db_session(db_path) as conn:
        defined_fields = fetch_custom_fields(conn)
        validated_custom_entries: list[tuple[int, str]] = []
        for field in defined_fields:
            raw_val = provided_custom.get(field["field_key"], "")
            str_val = "" if raw_val is None else str(raw_val).strip()
            if field["is_required"] and not str_val:
                raise ValidationError(f"{field['field_label']} is required.")
            if len(str_val) > 120:
                raise ValidationError(
                    f"{field['field_label']} cannot exceed 120 characters."
                )
            if str_val:
                validated_custom_entries.append((field["id"], str_val))

        try:
            student = insert_student(conn, norm_roll, clean_name, clean_class, clean_section)
        except sqlite3.IntegrityError as exc:
            raise ConflictError(
                f"A student with roll number '{norm_roll}' already exists."
            ) from exc

        insert_fee_record(
            conn=conn,
            student_id=student["id"],
            fee_month=clean_month,
            fee_amount=valid_fee,
            paid_amount=valid_paid,
            payment_status=fee_status,
            due_date="2026-11-10",
        )

        for field_id, val in validated_custom_entries:
            upsert_student_custom_value(conn, student["id"], field_id, val)

        stored_custom = fetch_custom_values_for_student(conn, student["id"])
        return {
            **student,
            "total_assigned_fees": valid_fee,
            "total_paid_fees": valid_paid,
            "outstanding_fees": round(valid_fee - valid_paid, 2),
            "attendance_percentage": 0.0,
            "present_days": 0,
            "total_recorded_days": 0,
            "custom_fields": stored_custom,
        }
