"""Test Cases 7, 8, 9, and 10 (Attendance validation): Percentages & duplicate guard."""

from backend.calculations.attendance_calculator import calculate_attendance_percentage
from backend.database.connection import db_session


def test_tc07_calculate_attendance_percentage():
    """TC-07: Calculate attendance percentage = (Days Present / Recorded Days) * 100."""
    assert calculate_attendance_percentage(9, 10) == 90.0
    assert calculate_attendance_percentage(7, 8) == 87.5
    assert calculate_attendance_percentage(0, 0) == 0.0


def test_tc08_class_wise_attendance_from_actual_records(staff_client, seeded_db):
    """TC-08: Class-wise attendance percentage matches actual SQLite records."""
    res = staff_client.get("/api/summary")
    assert res.status_code == 200
    data = res.get_json()
    class_rows = data["class_attendance"]
    assert len(class_rows) == 10

    with db_session(seeded_db) as conn:
        for row in class_rows:
            db_row = conn.execute(
                """
                SELECT
                    SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS p,
                    COUNT(a.id) AS t
                FROM Students s
                JOIN Attendance a ON a.student_id = s.id
                WHERE s.class_name = ?;
                """,
                (row["class_name"],),
            ).fetchone()
            expected_pct = calculate_attendance_percentage(db_row["p"], db_row["t"])
            assert row["present_days"] == db_row["p"]
            assert row["total_recorded_days"] == db_row["t"]
            assert row["attendance_percentage"] == expected_pct


def test_tc09_prevent_duplicate_attendance_same_student_and_date(staff_client):
    """TC-09: Prevent duplicate attendance for the same student and date."""
    new_date = "2026-11-20"
    first = staff_client.post(
        "/api/attendance",
        json={"roll_number": "AN-101", "attendance_date": new_date, "status": "Present"},
    )
    assert first.status_code == 201
    assert first.get_json()["ok"] is True

    duplicate = staff_client.post(
        "/api/attendance",
        json={"roll_number": "AN-101", "attendance_date": new_date, "status": "Absent"},
    )
    assert duplicate.status_code == 409
    assert duplicate.get_json()["ok"] is False
    assert "already recorded" in duplicate.get_json()["error"].lower()


def test_tc10b_validate_incorrect_attendance_input(staff_client):
    """TC-10 (Attendance): Reject invalid status, invalid date, or empty roll number."""
    bad_status = staff_client.post(
        "/api/attendance",
        json={"roll_number": "AN-101", "attendance_date": "2026-11-21", "status": "Late"},
    )
    assert bad_status.status_code == 400
    assert bad_status.get_json()["ok"] is False

    bad_date = staff_client.post(
        "/api/attendance",
        json={"roll_number": "AN-101", "attendance_date": "21-11-2026", "status": "Present"},
    )
    assert bad_date.status_code == 400
    assert bad_date.get_json()["ok"] is False

    empty_roll = staff_client.post(
        "/api/attendance",
        json={"roll_number": "   ", "attendance_date": "2026-11-21", "status": "Present"},
    )
    assert empty_roll.status_code == 400
    assert empty_roll.get_json()["ok"] is False
