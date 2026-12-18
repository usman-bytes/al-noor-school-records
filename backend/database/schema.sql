-- Al-Noor Public School Records System
-- Core 3-table SQLite Schema (Students, Fees, Attendance)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    roll_number TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    class_name TEXT NOT NULL,
    section TEXT NOT NULL DEFAULT 'A',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS Fees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    fee_month TEXT NOT NULL,
    fee_amount REAL NOT NULL CHECK (fee_amount >= 0),
    paid_amount REAL NOT NULL DEFAULT 0 CHECK (paid_amount >= 0 AND paid_amount <= fee_amount),
    payment_status TEXT NOT NULL CHECK (payment_status IN ('Paid', 'Pending', 'Unpaid')),
    due_date TEXT,
    FOREIGN KEY (student_id) REFERENCES Students(id) ON DELETE CASCADE,
    UNIQUE (student_id, fee_month)
);

CREATE TABLE IF NOT EXISTS Attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    attendance_date TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Present', 'Absent')),
    FOREIGN KEY (student_id) REFERENCES Students(id) ON DELETE CASCADE,
    UNIQUE (student_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_students_roll ON Students(roll_number);
CREATE INDEX IF NOT EXISTS idx_students_class ON Students(class_name);
CREATE INDEX IF NOT EXISTS idx_fees_student ON Fees(student_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON Attendance(student_id, attendance_date);
