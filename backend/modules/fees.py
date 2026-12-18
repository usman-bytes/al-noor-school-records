"""Fee management, parent fee-status lookup, and school-wide summary services."""

from pathlib import Path
import sqlite3
from typing import Any

from backend.calculations.attendance_calculator import summarize_attendance_records
from backend.calculations.fee_calculator import derive_payment_status, summarize_fee_records
from backend.database.connection import db_session
from backend.database.queries import (
    delete_fee_record,
    fetch_all_fees,
    fetch_attendance_for_student,
    fetch_distinct_classes,
    fetch_fee_by_id,
    fetch_fees_for_student,
    fetch_student_by_roll,
    insert_fee_record,
    update_fee_payment,
    update_fee_record_full,
)
from backend.modules.attendance import get_class_attendance_breakdown
from backend.modules.students import STUDENT_NOT_FOUND_MSG
from backend.validation.input_validation import (
    ConflictError,
    NotFoundError,
    ValidationError,
    validate_attendance_date,
    validate_fee_amounts,
    validate_paid_amount_only,
    validate_roll_number,
)


def list_fees(
    class_name: str = "",
    fee_month: str = "",
    status: str = "",
    search: str = "",
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Return filtered fee records with recalculated assigned, paid, and unpaid totals."""
    with db_session(db_path) as conn:
        records = fetch_all_fees(
            conn,
            class_name=class_name,
            fee_month=fee_month,
            status=status,
            search=search,
        )
        classes = fetch_distinct_classes(conn)
        month_rows = conn.execute(
            "SELECT DISTINCT fee_month FROM Fees ORDER BY due_date ASC, id ASC;"
        ).fetchall()
        months = [r["fee_month"] for r in month_rows]
        summary = summarize_fee_records(records)
        for item in records:
            item["outstanding_amount"] = round(
                float(item["fee_amount"]) - float(item["paid_amount"]), 2
            )
        return {
            "records": records,
            "count": len(records),
            "summary": summary,
            "classes": classes,
            "months": months,
        }


def update_fee_record_payment(
    fee_id: int,
    paid_amount: object,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Validate payment amount and update the fee record status and totals."""
    with db_session(db_path) as conn:
        existing = fetch_fee_by_id(conn, fee_id)
        if not existing:
            raise NotFoundError("Fee record not found.")

        validated_paid = validate_paid_amount_only(paid_amount, float(existing["fee_amount"]))
        new_status = derive_payment_status(float(existing["fee_amount"]), validated_paid)
        updated = update_fee_payment(conn, fee_id, validated_paid, new_status)
        if updated:
            updated["outstanding_amount"] = round(
                float(updated["fee_amount"]) - float(updated["paid_amount"]), 2
            )

        all_fees = fetch_all_fees(conn)
        return {
            "record": updated,
            "school_fee_summary": summarize_fee_records(all_fees),
        }


def create_fee_record(
    roll_number: object,
    fee_month: object,
    fee_amount: object,
    paid_amount: object = 0,
    due_date: object = None,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Create a new fee record for an existing student."""
    normalized_roll = validate_roll_number(roll_number)
    if not isinstance(fee_month, str) or not fee_month.strip():
        raise ValidationError("Fee month is required (e.g., December 2026).")
    clean_month = " ".join(fee_month.strip().split())
    valid_fee, valid_paid = validate_fee_amounts(fee_amount, paid_amount)
    valid_due = (
        validate_attendance_date(due_date)
        if (isinstance(due_date, str) and due_date.strip())
        else None
    )
    status = derive_payment_status(valid_fee, valid_paid)

    with db_session(db_path) as conn:
        student = fetch_student_by_roll(conn, normalized_roll)
        if not student:
            raise NotFoundError(STUDENT_NOT_FOUND_MSG)
        try:
            created = insert_fee_record(
                conn=conn,
                student_id=student["id"],
                fee_month=clean_month,
                fee_amount=valid_fee,
                paid_amount=valid_paid,
                payment_status=status,
                due_date=valid_due,
            )
        except sqlite3.IntegrityError as exc:
            raise ConflictError(
                f"A fee record for {student['roll_number']} in {clean_month} already exists."
            ) from exc
        if created:
            created["outstanding_amount"] = round(
                float(created["fee_amount"]) - float(created["paid_amount"]), 2
            )
        return created


def edit_fee_record(
    fee_id: int,
    fee_month: object,
    fee_amount: object,
    paid_amount: object,
    due_date: object = None,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Update month, assigned fee, paid amount, and due date for a fee record."""
    if not isinstance(fee_month, str) or not fee_month.strip():
        raise ValidationError("Fee month is required.")
    clean_month = " ".join(fee_month.strip().split())
    valid_fee, valid_paid = validate_fee_amounts(fee_amount, paid_amount)
    valid_due = (
        validate_attendance_date(due_date)
        if (isinstance(due_date, str) and due_date.strip())
        else None
    )
    status = derive_payment_status(valid_fee, valid_paid)

    with db_session(db_path) as conn:
        existing = fetch_fee_by_id(conn, fee_id)
        if not existing:
            raise NotFoundError("Fee record not found.")
        try:
            updated = update_fee_record_full(
                conn=conn,
                fee_id=fee_id,
                fee_month=clean_month,
                fee_amount=valid_fee,
                paid_amount=valid_paid,
                payment_status=status,
                due_date=valid_due,
            )
        except sqlite3.IntegrityError as exc:
            raise ConflictError(
                f"A fee record for {existing['roll_number']} in {clean_month} already exists."
            ) from exc
        if updated:
            updated["outstanding_amount"] = round(
                float(updated["fee_amount"]) - float(updated["paid_amount"]), 2
            )
        return updated


def remove_fee_record(fee_id: int, db_path: Path | str | None = None) -> None:
    """Delete a fee record by ID."""
    with db_session(db_path) as conn:
        deleted = delete_fee_record(conn, fee_id)
        if not deleted:
            raise NotFoundError("Fee record not found.")


def lookup_parent_fee_status(
    roll_number: object,
    db_path: Path | str | None = None,
) -> dict[str, Any]:
    """Parent portal fee lookup: validate roll number, query SQLite, and calculate totals."""
    normalized_roll = validate_roll_number(roll_number)
    with db_session(db_path) as conn:
        student = fetch_student_by_roll(conn, normalized_roll)
        if not student:
            raise NotFoundError(STUDENT_NOT_FOUND_MSG)

        fee_records = fetch_fees_for_student(conn, student["id"])
        for row in fee_records:
            row["outstanding_amount"] = round(
                float(row["fee_amount"]) - float(row["paid_amount"]), 2
            )

        attendance_records = fetch_attendance_for_student(conn, student["id"])
        attendance_summary = summarize_attendance_records(attendance_records)
        summary = summarize_fee_records(fee_records)
        if summary["total_unpaid"] == 0:
            overall_status = "Paid"
        elif summary["total_paid"] == 0:
            overall_status = "Unpaid"
        else:
            overall_status = "Pending"

        return {
            "student": student,
            "overall_status": overall_status,
            "fee_summary": summary,
            "records": fee_records,
            "attendance_summary": attendance_summary,
            "attendance_records": attendance_records,
        }


def get_dashboard_summary(db_path: Path | str | None = None) -> dict[str, Any]:
    """Compute overall school summary metrics for Staff Dashboard."""
    with db_session(db_path) as conn:
        total_students = conn.execute("SELECT COUNT(*) FROM Students;").fetchone()[0]
        all_fees = fetch_all_fees(conn)
        fee_summary = summarize_fee_records(all_fees)

        all_attendance = conn.execute("SELECT status FROM Attendance;").fetchall()
        attendance_summary = summarize_attendance_records(all_attendance)
        class_attendance = get_class_attendance_breakdown(conn=conn)

        return {
            "total_students": total_students,
            "fee_summary": fee_summary,
            "attendance_summary": attendance_summary,
            "class_attendance": class_attendance,
        }
