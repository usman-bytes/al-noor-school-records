"""Seed script creating 50 dummy students with linked fee and attendance records."""

from pathlib import Path
import os
import sqlite3

from werkzeug.security import generate_password_hash

from backend.config import get_database_path
from backend.database.connection import db_session, init_db

# 50 realistic dummy students across Class 1 to Class 10 (5 per class, Sections A & B)
DUMMY_STUDENTS: list[tuple[str, str, str, str]] = [
    ("AN-101", "Ayesha Khan", "Class 1", "A"),
    ("AN-102", "Bilal Ahmed", "Class 1", "A"),
    ("AN-103", "Zainab Tariq", "Class 1", "A"),
    ("AN-104", "Hamza Raza", "Class 1", "B"),
    ("AN-105", "Fatima Noor", "Class 1", "B"),
    ("AN-201", "Umar Farooq", "Class 2", "A"),
    ("AN-202", "Maryam Siddiqui", "Class 2", "A"),
    ("AN-203", "Saad Mahmood", "Class 2", "A"),
    ("AN-204", "Hira Salman", "Class 2", "B"),
    ("AN-205", "Ali Hassan", "Class 2", "B"),
    ("AN-301", "Sanaullah Malik", "Class 3", "A"),
    ("AN-302", "Laiba Qureshi", "Class 3", "A"),
    ("AN-303", "Daniyal Sheikh", "Class 3", "A"),
    ("AN-304", "Amina Javed", "Class 3", "B"),
    ("AN-305", "Hassan Iqbal", "Class 3", "B"),
    ("AN-401", "Iqra Yousuf", "Class 4", "A"),
    ("AN-402", "Zain Abbas", "Class 4", "A"),
    ("AN-403", "Noor-ul-Ain", "Class 4", "A"),
    ("AN-404", "Talha Nadeem", "Class 4", "B"),
    ("AN-405", "Mahnoor Asif", "Class 4", "B"),
    ("AN-501", "Usman Ghani", "Class 5", "A"),
    ("AN-502", "Areeba Waqar", "Class 5", "A"),
    ("AN-503", "Rayyan Butt", "Class 5", "A"),
    ("AN-504", "Khadija Shahid", "Class 5", "B"),
    ("AN-505", "Subhan Khalid", "Class 5", "B"),
    ("AN-601", "Maham Sohail", "Class 6", "A"),
    ("AN-602", "Arham Nawaz", "Class 6", "A"),
    ("AN-603", "Eman Bashir", "Class 6", "A"),
    ("AN-604", "Fawad Hussain", "Class 6", "B"),
    ("AN-605", "Hafsa Kamran", "Class 6", "B"),
    ("AN-701", "Taha Imtiaz", "Class 7", "A"),
    ("AN-702", "Rida Zubair", "Class 7", "A"),
    ("AN-703", "Salman Haider", "Class 7", "A"),
    ("AN-704", "Zoya Akhtar", "Class 7", "B"),
    ("AN-705", "Ibrahim Mirza", "Class 7", "B"),
    ("AN-801", "Nida Parveen", "Class 8", "A"),
    ("AN-802", "Haris Shakeel", "Class 8", "A"),
    ("AN-803", "Aliza Rehman", "Class 8", "A"),
    ("AN-804", "Owais Munir", "Class 8", "B"),
    ("AN-805", "Saba Zahid", "Class 8", "B"),
    ("AN-901", "Huzaifa Ashraf", "Class 9", "A"),
    ("AN-902", "Nimra Saleem", "Class 9", "A"),
    ("AN-903", "Affan Rasheed", "Class 9", "A"),
    ("AN-904", "Bushra Aziz", "Class 9", "B"),
    ("AN-905", "Sameer Anwar", "Class 9", "B"),
    ("AN-1001", "Muneeb Ur Rehman", "Class 10", "A"),
    ("AN-1002", "Kinza Farhan", "Class 10", "A"),
    ("AN-1003", "Ahsan Raza", "Class 10", "A"),
    ("AN-1004", "Tehreem Fatima", "Class 10", "B"),
    ("AN-1005", "Waleed Akram", "Class 10", "B"),
]

# Monthly fee schedule by grade band (PKR)
FEE_BY_CLASS: dict[str, float] = {
    "Class 1": 2500.0,
    "Class 2": 2500.0,
    "Class 3": 2800.0,
    "Class 4": 2800.0,
    "Class 5": 3000.0,
    "Class 6": 3400.0,
    "Class 7": 3400.0,
    "Class 8": 3800.0,
    "Class 9": 4200.0,
    "Class 10": 4500.0,
}

FEE_MONTHS: list[tuple[str, str]] = [
    ("September 2026", "2026-09-10"),
    ("October 2026", "2026-10-10"),
    ("November 2026", "2026-11-10"),
]

ATTENDANCE_DATES: list[str] = [
    "2026-11-02",
    "2026-11-03",
    "2026-11-04",
    "2026-11-05",
    "2026-11-06",
    "2026-11-09",
    "2026-11-10",
    "2026-11-11",
    "2026-11-12",
    "2026-11-13",
]


def _derive_fee_payment(idx: int, month_idx: int, fee_amount: float) -> tuple[float, str]:
    """Generate deterministic Paid / Pending / Unpaid mixes across the 50 dummy students."""
    if month_idx == 0:
        # September mostly paid, a few pending/unpaid
        if idx % 10 == 9:
            return round(fee_amount * 0.5, 2), "Pending"
        if idx % 15 == 14:
            return 0.0, "Unpaid"
        return fee_amount, "Paid"
    if month_idx == 1:
        # October mixed
        if idx % 5 == 0:
            return 0.0, "Unpaid"
        if idx % 4 == 0:
            return round(fee_amount * 0.5, 2), "Pending"
        return fee_amount, "Paid"
    # November has more pending/unpaid for realistic parent fee-status demos
    if idx % 3 == 0:
        return 0.0, "Unpaid"
    if idx % 3 == 1:
        return round(fee_amount * 0.4, 2), "Pending"
    return fee_amount, "Paid"


def _ensure_staff_and_custom_fields(conn: sqlite3.Connection) -> None:
    """Ensure default staff admin user and starter custom fields exist."""
    staff_count = conn.execute("SELECT COUNT(*) FROM StaffUsers;").fetchone()[0]
    if staff_count == 0:
        default_pw = os.environ.get("STAFF_ADMIN_PASSWORD", "alnoor2026")
        conn.execute(
            """
            INSERT INTO StaffUsers (username, password_hash, full_name)
            VALUES (?, ?, ?);
            """,
            ("admin", generate_password_hash(default_pw), "School Administrator"),
        )

    cf_count = conn.execute("SELECT COUNT(*) FROM CustomFields;").fetchone()[0]
    if cf_count == 0:
        conn.executemany(
            """
            INSERT INTO CustomFields (field_key, field_label, field_type, is_required)
            VALUES (?, ?, ?, ?);
            """,
            [
                ("guardian_name", "Guardian Name", "text", 0),
                ("contact_phone", "Parent Contact", "tel", 0),
            ],
        )


def seed_database(db_path: Path | str | None = None, reset: bool = False) -> dict[str, int]:
    """Initialize schema and insert 50 dummy students with fee and attendance records."""
    resolved = init_db(db_path)
    with db_session(resolved) as conn:
        if reset:
            conn.execute("DELETE FROM StudentCustomValues;")
            conn.execute("DELETE FROM CustomFields;")
            conn.execute("DELETE FROM StaffUsers;")
            conn.execute("DELETE FROM Attendance;")
            conn.execute("DELETE FROM Fees;")
            conn.execute("DELETE FROM Students;")

        _ensure_staff_and_custom_fields(conn)

        existing_count = conn.execute("SELECT COUNT(*) FROM Students;").fetchone()[0]
        if existing_count > 0:
            fees_count = conn.execute("SELECT COUNT(*) FROM Fees;").fetchone()[0]
            attendance_count = conn.execute("SELECT COUNT(*) FROM Attendance;").fetchone()[0]
            return {
                "students": existing_count,
                "fees": fees_count,
                "attendance": attendance_count,
                "seeded_now": 0,
            }

        for idx, (roll_number, full_name, class_name, section) in enumerate(DUMMY_STUDENTS):
            cursor = conn.execute(
                """
                INSERT INTO Students (roll_number, full_name, class_name, section)
                VALUES (?, ?, ?, ?);
                """,
                (roll_number, full_name, class_name, section),
            )
            student_id = cursor.lastrowid
            base_fee = FEE_BY_CLASS[class_name]

            for month_idx, (fee_month, due_date) in enumerate(FEE_MONTHS):
                paid_amount, payment_status = _derive_fee_payment(idx, month_idx, base_fee)
                conn.execute(
                    """
                    INSERT INTO Fees (student_id, fee_month, fee_amount, paid_amount, payment_status, due_date)
                    VALUES (?, ?, ?, ?, ?, ?);
                    """,
                    (student_id, fee_month, base_fee, paid_amount, payment_status, due_date),
                )

            for day_idx, attendance_date in enumerate(ATTENDANCE_DATES):
                # Deterministic realistic attendance (~82-95% depending on student/class)
                is_absent = ((idx * 3 + day_idx * 5) % 11 == 0) or (
                    idx % 7 == 0 and day_idx % 4 == 2
                )
                status = "Absent" if is_absent else "Present"
                conn.execute(
                    """
                    INSERT INTO Attendance (student_id, attendance_date, status)
                    VALUES (?, ?, ?);
                    """,
                    (student_id, attendance_date, status),
                )

        students_count = conn.execute("SELECT COUNT(*) FROM Students;").fetchone()[0]
        fees_count = conn.execute("SELECT COUNT(*) FROM Fees;").fetchone()[0]
        attendance_count = conn.execute("SELECT COUNT(*) FROM Attendance;").fetchone()[0]
        return {
            "students": students_count,
            "fees": fees_count,
            "attendance": attendance_count,
            "seeded_now": 1,
        }


def ensure_seeded(db_path: Path | str | None = None) -> sqlite3.Connection | None:
    """Ensure the database exists and is seeded with the 50 dummy records."""
    seed_database(db_path=db_path, reset=False)
    return None


if __name__ == "__main__":
    target = get_database_path()
    summary = seed_database(target, reset=True)
    print(
        f"Seeded {summary['students']} students, {summary['fees']} fee records, "
        f"and {summary['attendance']} attendance records at {target}"
    )
