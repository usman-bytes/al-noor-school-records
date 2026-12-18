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


class AuthError(AppError):
    """Raised when staff authentication is missing or invalid."""

    status_code = 401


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


VALID_CUSTOM_FIELD_TYPES = ("text", "number", "date", "tel")
VALID_CLASSES = tuple(f"Class {i}" for i in range(1, 11))


def validate_student_name(name: object) -> str:
    """Validate non-empty student full name."""
    if name is None or not isinstance(name, str) or len(name.strip()) < 2:
        raise ValidationError("Student full name must be at least 2 characters.")
    cleaned = " ".join(name.strip().split())
    if len(cleaned) > 80:
        raise ValidationError("Student full name cannot exceed 80 characters.")
    return cleaned


def validate_class_and_section(class_name: object, section: object) -> tuple[str, str]:
    """Validate student class name and single-letter section."""
    if class_name is None or not isinstance(class_name, str) or not class_name.strip():
        raise ValidationError("Class name is required (e.g., Class 1).")
    cls_clean = " ".join(class_name.strip().split())
    if cls_clean not in VALID_CLASSES:
        raise ValidationError("Class must be between Class 1 and Class 10.")

    sec_clean = "A" if section is None else str(section).strip().upper()
    if not sec_clean or not re.match(r"^[A-Z]$", sec_clean):
        raise ValidationError("Section must be a single letter (e.g., A or B).")
    return cls_clean, sec_clean


def validate_optional_non_negative_number(value: object, field_name: str) -> float | None:
    """Parse an optional numeric value if provided and non-empty."""
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    parsed = _parse_number(value, field_name)
    if parsed < 0:
        raise ValidationError(f"{field_name} cannot be negative.")
    return parsed


def validate_custom_field_definition(
    field_label: object,
    field_type: object = "text",
    is_required: object = False,
) -> tuple[str, str, str, int]:
    """Validate and build a slug key for a configurable student custom field."""
    if field_label is None or not isinstance(field_label, str) or len(field_label.strip()) < 2:
        raise ValidationError("Field label must be at least 2 characters.")
    label_clean = " ".join(field_label.strip().split())
    if len(label_clean) > 40:
        raise ValidationError("Field label cannot exceed 40 characters.")

    slug = re.sub(r"[^a-z0-9]+", "_", label_clean.lower()).strip("_")
    if len(slug) < 2:
        raise ValidationError("Field label must contain alphanumeric characters.")

    type_clean = str(field_type or "text").strip().lower()
    if type_clean not in VALID_CUSTOM_FIELD_TYPES:
        raise ValidationError("Field type must be text, number, date, or tel.")

    req_flag = 1 if bool(is_required) else 0
    return slug, label_clean, type_clean, req_flag


def validate_password_change(
    current_password: object,
    new_password: object,
    confirm_password: object,
) -> tuple[str, str]:
    """Validate current and new staff password inputs."""
    if not isinstance(current_password, str) or not current_password:
        raise ValidationError("Current password is required.")
    if not isinstance(new_password, str) or len(new_password) < 6:
        raise ValidationError("New password must be at least 6 characters long.")
    if new_password != confirm_password:
        raise ValidationError("New password and confirmation password do not match.")
    if new_password == current_password:
        raise ValidationError("New password must be different from your current password.")
    return current_password, new_password
