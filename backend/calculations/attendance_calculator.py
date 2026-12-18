"""Attendance percentage calculations strictly from recorded database rows."""

from typing import Iterable, Mapping


def calculate_attendance_percentage(present_days: int, total_recorded_days: int) -> float:
    """Compute (Days Present / Total Recorded Attendance Days) * 100."""
    if total_recorded_days <= 0:
        return 0.0
    return round((present_days / total_recorded_days) * 100.0, 2)


def summarize_attendance_records(records: Iterable[Mapping[str, object]]) -> dict[str, object]:
    """Compute overall attendance summary from recorded attendance rows."""
    present_days = 0
    absent_days = 0
    for row in records:
        if row["status"] == "Present":
            present_days += 1
        elif row["status"] == "Absent":
            absent_days += 1
    total_recorded = present_days + absent_days
    return {
        "present_days": present_days,
        "absent_days": absent_days,
        "total_recorded_days": total_recorded,
        "attendance_percentage": calculate_attendance_percentage(present_days, total_recorded),
    }
