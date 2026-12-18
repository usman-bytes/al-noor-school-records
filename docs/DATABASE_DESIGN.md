# Database Design — Al-Noor Public School Records System

## 1. Excel vs SQLite Comparison (CCP Design Decision)

| Criterion | Scattered Excel Files / Paper Registers | SQLite Relational Database |
| :--- | :--- | :--- |
| **Data Integrity** | High risk of duplicate entries, typos, and overwritten cells | Enforces `UNIQUE` roll numbers, `FOREIGN KEY` links, and `CHECK` constraints |
| **Duplicate Prevention** | Manual checking needed to avoid double attendance | `UNIQUE (student_id, attendance_date)` blocks duplicates automatically |
| **Calculations** | Error-prone manual sums across sheets | Accurate SQL aggregation + Python formulas (`Outstanding = Assigned − Paid`) |
| **Lookup Speed** | Slow manual searching across multiple workbooks | Indexed `roll_number` lookup in milliseconds (`idx_students_roll`) |
| **Cost & Hardware** | Requires manual effort; scales poorly | Zero-cost, single-file DB (`data/school.db`), ideal for 2 older school PCs |

**Justification:** SQLite provides structured tables, relational integrity, and fast parameterized queries without server overhead or licensing cost.

---

## 2. Entity-Relationship Schema (3 Core Tables)

```mermaid
erDiagram
    STUDENTS ||--o{ FEES : "has"
    STUDENTS ||--o{ ATTENDANCE : "records"

    STUDENTS {
        INTEGER id PK
        TEXT roll_number UK
        TEXT full_name
        TEXT class_name
        TEXT section
        TEXT created_at
    }

    FEES {
        INTEGER id PK
        INTEGER student_id FK
        TEXT fee_month
        REAL fee_amount
        REAL paid_amount
        TEXT payment_status
        TEXT due_date
    }

    ATTENDANCE {
        INTEGER id PK
        INTEGER student_id FK
        TEXT attendance_date
        TEXT status
    }
```

## 3. Constraints & Formulas
- **Students:** `roll_number` is `UNIQUE NOT NULL`.
- **Fees:** `fee_amount >= 0`, `0 <= paid_amount <= fee_amount`, `payment_status IN ('Paid', 'Pending', 'Unpaid')`, `UNIQUE (student_id, fee_month)`.
  - `Outstanding Fee = Total Assigned Fees − Total Paid Fees`
- **Attendance:** `status IN ('Present', 'Absent')`, `UNIQUE (student_id, attendance_date)`.
  - `Attendance Percentage = (Days Present ÷ Total Recorded Attendance Days) × 100`
