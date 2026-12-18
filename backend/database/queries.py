"""Parameterized SQLite queries for Students, Fees, and Attendance."""

import sqlite3
from typing import Any


def _rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(row) for row in rows]


def fetch_students(
    conn: sqlite3.Connection,
    search: str = "",
    class_name: str = "",
) -> list[dict[str, Any]]:
    """Return students optionally filtered by roll number/name search and class."""
    sql = """
        SELECT id, roll_number, full_name, class_name, section, created_at
        FROM Students
        WHERE 1=1
    """
    params: list[Any] = []
    if search:
        like_term = f"%{search.strip()}%"
        sql += " AND (UPPER(roll_number) LIKE UPPER(?) OR LOWER(full_name) LIKE LOWER(?))"
        params.extend([like_term, like_term])
    if class_name and class_name != "All":
        sql += " AND class_name = ?"
        params.append(class_name)
    sql += " ORDER BY id ASC;"
    rows = conn.execute(sql, params).fetchall()
    return _rows_to_dicts(rows)


def fetch_student_by_roll(conn: sqlite3.Connection, roll_number: str) -> dict[str, Any] | None:
    """Return a single student matching roll_number (case-insensitive) or None."""
    row = conn.execute(
        """
        SELECT id, roll_number, full_name, class_name, section, created_at
        FROM Students
        WHERE UPPER(roll_number) = UPPER(?);
        """,
        (roll_number,),
    ).fetchone()
    return dict(row) if row else None


def fetch_distinct_classes(conn: sqlite3.Connection) -> list[str]:
    """Return ordered list of class names present in Students."""
    rows = conn.execute(
        """
        SELECT DISTINCT class_name
        FROM Students
        ORDER BY CAST(REPLACE(class_name, 'Class ', '') AS INTEGER) ASC, class_name ASC;
        """
    ).fetchall()
    return [row["class_name"] for row in rows]


def fetch_fees_for_student(conn: sqlite3.Connection, student_id: int) -> list[dict[str, Any]]:
    """Return all fee records for a given student ordered chronologically."""
    rows = conn.execute(
        """
        SELECT id, student_id, fee_month, fee_amount, paid_amount, payment_status, due_date
        FROM Fees
        WHERE student_id = ?
        ORDER BY due_date ASC, id ASC;
        """,
        (student_id,),
    ).fetchall()
    return _rows_to_dicts(rows)


def fetch_all_fees(
    conn: sqlite3.Connection,
    class_name: str = "",
    fee_month: str = "",
    status: str = "",
    search: str = "",
) -> list[dict[str, Any]]:
    """Return joined fee and student records with optional filters."""
    sql = """
        SELECT
            f.id,
            f.student_id,
            s.roll_number,
            s.full_name,
            s.class_name,
            s.section,
            f.fee_month,
            f.fee_amount,
            f.paid_amount,
            f.payment_status,
            f.due_date
        FROM Fees f
        JOIN Students s ON s.id = f.student_id
        WHERE 1=1
    """
    params: list[Any] = []
    if class_name and class_name != "All":
        sql += " AND s.class_name = ?"
        params.append(class_name)
    if fee_month and fee_month != "All":
        sql += " AND f.fee_month = ?"
        params.append(fee_month)
    if status and status != "All":
        sql += " AND f.payment_status = ?"
        params.append(status)
    if search:
        like_term = f"%{search.strip()}%"
        sql += " AND (UPPER(s.roll_number) LIKE UPPER(?) OR LOWER(s.full_name) LIKE LOWER(?))"
        params.extend([like_term, like_term])
    sql += " ORDER BY s.id ASC, f.due_date ASC, f.id ASC;"
    rows = conn.execute(sql, params).fetchall()
    return _rows_to_dicts(rows)


def fetch_fee_by_id(conn: sqlite3.Connection, fee_id: int) -> dict[str, Any] | None:
    """Return a single fee record joined with student metadata."""
    row = conn.execute(
        """
        SELECT
            f.id,
            f.student_id,
            s.roll_number,
            s.full_name,
            s.class_name,
            s.section,
            f.fee_month,
            f.fee_amount,
            f.paid_amount,
            f.payment_status,
            f.due_date
        FROM Fees f
        JOIN Students s ON s.id = f.student_id
        WHERE f.id = ?;
        """,
        (fee_id,),
    ).fetchone()
    return dict(row) if row else None


def update_fee_payment(
    conn: sqlite3.Connection,
    fee_id: int,
    paid_amount: float,
    payment_status: str,
) -> dict[str, Any] | None:
    """Update paid_amount and payment_status on an existing fee record."""
    conn.execute(
        """
        UPDATE Fees
        SET paid_amount = ?, payment_status = ?
        WHERE id = ?;
        """,
        (paid_amount, payment_status, fee_id),
    )
    return fetch_fee_by_id(conn, fee_id)


def update_fee_record_full(
    conn: sqlite3.Connection,
    fee_id: int,
    fee_month: str,
    fee_amount: float,
    paid_amount: float,
    payment_status: str,
    due_date: str | None = None,
) -> dict[str, Any] | None:
    """Update all editable fields on an existing fee record."""
    conn.execute(
        """
        UPDATE Fees
        SET fee_month = ?, fee_amount = ?, paid_amount = ?, payment_status = ?, due_date = ?
        WHERE id = ?;
        """,
        (fee_month, fee_amount, paid_amount, payment_status, due_date, fee_id),
    )
    return fetch_fee_by_id(conn, fee_id)


def delete_fee_record(conn: sqlite3.Connection, fee_id: int) -> bool:
    """Delete a fee record by ID."""
    cursor = conn.execute("DELETE FROM Fees WHERE id = ?;", (fee_id,))
    return cursor.rowcount > 0


def fetch_attendance_records(
    conn: sqlite3.Connection,
    class_name: str = "",
    attendance_date: str = "",
    search: str = "",
) -> list[dict[str, Any]]:
    """Return attendance rows joined with student information."""
    sql = """
        SELECT
            a.id,
            a.student_id,
            s.roll_number,
            s.full_name,
            s.class_name,
            s.section,
            a.attendance_date,
            a.status
        FROM Attendance a
        JOIN Students s ON s.id = a.student_id
        WHERE 1=1
    """
    params: list[Any] = []
    if class_name and class_name != "All":
        sql += " AND s.class_name = ?"
        params.append(class_name)
    if attendance_date:
        sql += " AND a.attendance_date = ?"
        params.append(attendance_date)
    if search:
        like_term = f"%{search.strip()}%"
        sql += " AND (UPPER(s.roll_number) LIKE UPPER(?) OR LOWER(s.full_name) LIKE LOWER(?))"
        params.extend([like_term, like_term])
    sql += " ORDER BY a.attendance_date DESC, s.id ASC;"
    rows = conn.execute(sql, params).fetchall()
    return _rows_to_dicts(rows)


def fetch_attendance_for_student(
    conn: sqlite3.Connection, student_id: int
) -> list[dict[str, Any]]:
    """Return attendance records for a single student."""
    rows = conn.execute(
        """
        SELECT id, student_id, attendance_date, status
        FROM Attendance
        WHERE student_id = ?
        ORDER BY attendance_date DESC;
        """,
        (student_id,),
    ).fetchall()
    return _rows_to_dicts(rows)


def insert_attendance_record(
    conn: sqlite3.Connection,
    student_id: int,
    attendance_date: str,
    status: str,
) -> dict[str, Any]:
    """Insert a new attendance record for a student and date."""
    cursor = conn.execute(
        """
        INSERT INTO Attendance (student_id, attendance_date, status)
        VALUES (?, ?, ?);
        """,
        (student_id, attendance_date, status),
    )
    row = conn.execute(
        """
        SELECT
            a.id,
            a.student_id,
            s.roll_number,
            s.full_name,
            s.class_name,
            s.section,
            a.attendance_date,
            a.status
        FROM Attendance a
        JOIN Students s ON s.id = a.student_id
        WHERE a.id = ?;
        """,
        (cursor.lastrowid,),
    ).fetchone()
    return dict(row)


def fetch_attendance_by_id(
    conn: sqlite3.Connection, attendance_id: int
) -> dict[str, Any] | None:
    """Return a single attendance row joined with student info."""
    row = conn.execute(
        """
        SELECT
            a.id,
            a.student_id,
            s.roll_number,
            s.full_name,
            s.class_name,
            s.section,
            a.attendance_date,
            a.status
        FROM Attendance a
        JOIN Students s ON s.id = a.student_id
        WHERE a.id = ?;
        """,
        (attendance_id,),
    ).fetchone()
    return dict(row) if row else None


def update_attendance_record(
    conn: sqlite3.Connection,
    attendance_id: int,
    attendance_date: str,
    status: str,
) -> dict[str, Any] | None:
    """Update date and/or status on an existing attendance record."""
    conn.execute(
        """
        UPDATE Attendance
        SET attendance_date = ?, status = ?
        WHERE id = ?;
        """,
        (attendance_date, status, attendance_id),
    )
    return fetch_attendance_by_id(conn, attendance_id)


def delete_attendance_record(conn: sqlite3.Connection, attendance_id: int) -> bool:
    """Delete an attendance record by ID."""
    cursor = conn.execute("DELETE FROM Attendance WHERE id = ?;", (attendance_id,))
    return cursor.rowcount > 0


def fetch_class_attendance_aggregates(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Aggregate recorded attendance counts per class directly from SQLite."""
    rows = conn.execute(
        """
        SELECT
            s.class_name,
            COUNT(DISTINCT s.id) AS student_count,
            SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_days,
            SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_days,
            COUNT(a.id) AS total_recorded_days
        FROM Students s
        LEFT JOIN Attendance a ON a.student_id = s.id
        GROUP BY s.class_name
        ORDER BY CAST(REPLACE(s.class_name, 'Class ', '') AS INTEGER) ASC, s.class_name ASC;
        """
    ).fetchall()
    return _rows_to_dicts(rows)


def insert_student(
    conn: sqlite3.Connection,
    roll_number: str,
    full_name: str,
    class_name: str,
    section: str,
) -> dict[str, Any]:
    """Insert a new student record and return the created row."""
    cursor = conn.execute(
        """
        INSERT INTO Students (roll_number, full_name, class_name, section)
        VALUES (?, ?, ?, ?);
        """,
        (roll_number, full_name, class_name, section),
    )
    row = conn.execute(
        """
        SELECT id, roll_number, full_name, class_name, section, created_at
        FROM Students
        WHERE id = ?;
        """,
        (cursor.lastrowid,),
    ).fetchone()
    return dict(row)


def insert_fee_record(
    conn: sqlite3.Connection,
    student_id: int,
    fee_month: str,
    fee_amount: float,
    paid_amount: float,
    payment_status: str,
    due_date: str | None = None,
) -> dict[str, Any]:
    """Insert a fee record for a student."""
    cursor = conn.execute(
        """
        INSERT INTO Fees (student_id, fee_month, fee_amount, paid_amount, payment_status, due_date)
        VALUES (?, ?, ?, ?, ?, ?);
        """,
        (student_id, fee_month, fee_amount, paid_amount, payment_status, due_date),
    )
    return fetch_fee_by_id(conn, cursor.lastrowid)


def fetch_custom_fields(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Return all configured custom fields ordered by creation."""
    rows = conn.execute(
        """
        SELECT id, field_key, field_label, field_type, is_required, created_at
        FROM CustomFields
        ORDER BY id ASC;
        """
    ).fetchall()
    return _rows_to_dicts(rows)


def insert_custom_field(
    conn: sqlite3.Connection,
    field_key: str,
    field_label: str,
    field_type: str,
    is_required: int,
) -> dict[str, Any]:
    """Insert a new custom field definition."""
    cursor = conn.execute(
        """
        INSERT INTO CustomFields (field_key, field_label, field_type, is_required)
        VALUES (?, ?, ?, ?);
        """,
        (field_key, field_label, field_type, is_required),
    )
    row = conn.execute(
        """
        SELECT id, field_key, field_label, field_type, is_required, created_at
        FROM CustomFields
        WHERE id = ?;
        """,
        (cursor.lastrowid,),
    ).fetchone()
    return dict(row)


def delete_custom_field(conn: sqlite3.Connection, field_id: int) -> bool:
    """Delete a custom field definition and its cascading values."""
    cursor = conn.execute("DELETE FROM CustomFields WHERE id = ?;", (field_id,))
    return cursor.rowcount > 0


def upsert_student_custom_value(
    conn: sqlite3.Connection,
    student_id: int,
    field_id: int,
    field_value: str,
) -> None:
    """Insert or update a custom field value for a student."""
    conn.execute(
        """
        INSERT INTO StudentCustomValues (student_id, field_id, field_value)
        VALUES (?, ?, ?)
        ON CONFLICT(student_id, field_id)
        DO UPDATE SET field_value = excluded.field_value;
        """,
        (student_id, field_id, field_value),
    )


def fetch_custom_values_for_student(
    conn: sqlite3.Connection, student_id: int
) -> list[dict[str, Any]]:
    """Return custom field definitions paired with a student's stored values."""
    rows = conn.execute(
        """
        SELECT
            cf.id AS field_id,
            cf.field_key,
            cf.field_label,
            cf.field_type,
            cf.is_required,
            COALESCE(scv.field_value, '') AS field_value
        FROM CustomFields cf
        LEFT JOIN StudentCustomValues scv
            ON scv.field_id = cf.id AND scv.student_id = ?
        ORDER BY cf.id ASC;
        """,
        (student_id,),
    ).fetchall()
    return _rows_to_dicts(rows)


def fetch_staff_by_username(
    conn: sqlite3.Connection, username: str
) -> dict[str, Any] | None:
    """Fetch a staff admin user by username."""
    row = conn.execute(
        """
        SELECT id, username, password_hash, full_name, updated_at
        FROM StaffUsers
        WHERE LOWER(username) = LOWER(?);
        """,
        (username,),
    ).fetchone()
    return dict(row) if row else None


def update_staff_password_hash(
    conn: sqlite3.Connection, user_id: int, new_hash: str
) -> None:
    """Update a staff user's password hash and updated_at timestamp."""
    conn.execute(
        """
        UPDATE StaffUsers
        SET password_hash = ?, updated_at = datetime('now')
        WHERE id = ?;
        """,
        (new_hash, user_id),
    )
