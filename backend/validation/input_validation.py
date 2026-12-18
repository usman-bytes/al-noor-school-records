"""Validation helpers and structured domain errors for Al-Noor School Records."""

from datetime import datetime
import math
import re


class AppError(Exception):
    """Base application error with HTTP status code for clean API responses."""

    status_code = 400

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        if status_code is not None:
            self.status_code = status_code
        self.message = message


class ValidationError(AppError):
    """Raised when user input fails validation checks."""

    status_code = 400


class NotFoundError(AppError):
    """Raised when a requested student or record does not exist."""

    status_code = 404


class ConflictError(AppError):
    """Raised on duplicate records such as duplicate student/date attendance."""

    status_code = 409


ROLL_PATTERN = re.compile(r"^[A-Za-z0-9-]{2,20}$")
VALID_ATTENDANCE_STATUSES = ("Present", "Absent")


def validate_roll_number(roll_number: object) -> str:
    """Trim and validate a student roll number, returning normalized uppercase string."""
    if roll_number is None or not isinstance(roll_number, str):
        raise ValidationError("Please enter a valid roll number.")
    cleaned = roll_number.strip()
    if not cleaned:
        raise ValidationError("Roll number is required and cannot be empty.")
    if not ROLL_PATTERN.match(cleaned):
        raise ValidationError(
            "Roll number must be 2-20 characters using letters, numbers, or hyphens (e.g., AN-101)."
        )
    return cleaned.upper()


def _parse_number(value: object, field_name: str) -> float:
    """Parse a finite numeric value while rejecting booleans and invalid strings."""
    if isinstance(value, bool) or value is None or value == "":
        raise ValidationError(f"{field_name} must be a valid number.")
    try:
        parsed = float(value)
    except (TypeError, ValueError) as exc:
        raise ValidationError(f"{field_name} must be a valid numeric value.") from exc
    if not math.isfinite(parsed):
        raise ValidationError(f"{field_name} must be a finite numeric value.")
    return round(parsed, 2)


def validate_fee_amounts(fee_amount: object, paid_amount: object) -> tuple[float, float]:
    """Validate non-negative fee and paid amounts without allowing overpayment."""
    fee_val = _parse_number(fee_amount, "Fee amount")
    paid_val = _parse_number(paid_amount, "Paid amount")
    if fee_val < 0:
        raise ValidationError("Fee amount cannot be negative.")
    if paid_val < 0:
        raise ValidationError("Paid amount cannot be negative.")
    if paid_val > fee_val:
        raise ValidationError("Paid amount cannot exceed the assigned fee amount.")
    return fee_val, paid_val


def validate_paid_amount_only(paid_amount: object, fee_amount: float) -> float:
    """Validate a payment update against an existing assigned fee amount."""
    _, paid_val = validate_fee_amounts(fee_amount, paid_amount)
    return paid_val


def validate_attendance_status(status: object) -> str:
    """Validate attendance status as 'Present' or 'Absent' (case-insensitive)."""
    if status is None or not isinstance(status, str):
        raise ValidationError("Attendance status must be 'Present' or 'Absent'.")
    normalized = status.strip().capitalize()
    if normalized not in VALID_ATTENDANCE_STATUSES:
        raise ValidationError("Attendance status must be either 'Present' or 'Absent'.")
    return normalized


def validate_attendance_date(date_value: object) -> str:
    """Validate attendance date string in YYYY-MM-DD format."""
    if date_value is None or not isinstance(date_value, str):
        raise ValidationError("Attendance date is required in YYYY-MM-DD format.")
    cleaned = date_value.strip()
    if not cleaned:
        raise ValidationError("Attendance date cannot be empty.")
    try:
        datetime.strptime(cleaned, "%Y-%m-%d")
    except ValueError as exc:
        raise ValidationError("Attendance date must use YYYY-MM-DD format.") from exc
    return cleaned
