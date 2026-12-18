# Al-Noor Public School Records System

**Course:** GRE111 Application of ICT — CCP (Fall 2026)  
**Institution:** Iqra University, Faculty of Engineering Sciences and Technology (FEST), Computer Science Department  
**Instructor:** Ayaz Hussain Abbasi  

A simple, low-cost web application and installable PWA designed to digitise student attendance and fee records for **Al-Noor Public School** using **50 dummy student records**, integrating:

1. **Programming (Python / Flask):** Fee total calculations, class-wise attendance percentages, and strict input validation.
2. **Databases (SQLite):** Relational `Students`, `Fees`, and `Attendance` tables with foreign keys and unique constraints.
3. **Web Development (HTML, CSS, JavaScript, Vite, PWA):** Responsive desktop/mobile schooling UI with a Parent Fee-Status Portal and Staff Demo View.

---

## Architecture

`Web Page (HTML/CSS/JS + PWA) → Python Program (Flask API) → SQLite Database (data/school.db)`

---

## Application Workflow (Parent View & Staff View)

The top navigation bar includes a **Demo Role Switcher** (`Parent View` | `Staff Demo`) to demonstrate both user experiences cleanly on desktop and mobile (using a top navbar on desktop and a fixed bottom navigation bar on mobile).

### 1. Parent View Workflow (Fee-Status Portal)
Designed for parents to check fee status from home without visiting the school office (no admin or staff links are visible in this view):

1. **Open Portal:** The app opens in `Parent View` showing the Roll Number Lookup card (with quick demo chips like `AN-101`, `AN-105`, `AN-402`).
2. **Enter Roll Number:** Parent types a student's roll number and clicks **Check Fee Status**.
3. **Frontend & Python Validation:** JavaScript checks for empty/invalid format, then sends `GET /api/parent/fee-status?roll_number=...` to Flask, where Python trims and validates the roll number.
4. **SQLite Query & Calculation:** Python queries `Students` and `Fees` in SQLite and computes `Outstanding Balance = Total Assigned Fees − Total Paid Fees`.
5. **Display Result:**
   - **Valid roll number:** Displays the student's profile card (name, class, section, overall badge), summary metrics (Assigned, Paid, Outstanding), and month-by-month fee table.
   - **Unknown roll number:** Displays *"Student record not found. Please check the roll number and try again."*

### 2. Staff Admin Portal Workflow (Authentication Required)
Switching to **Staff Admin** requires signing in via `POST /api/auth/login` (initial demo credentials: `admin` / `alnoor2026`, hashed in SQLite `StaffUsers` and changeable anytime in **Settings**). Parent View remains public without sign-in.

1. **Dashboard (Summary):**
   - Calls `GET /api/summary` on load.
   - Displays 4 KPI cards: **Total Sample Students**, **Overall Attendance %**, **Total Fees Collected**, and **Total Unpaid / Outstanding**.
   - Displays the **Class-Wise Attendance Percentage** table calculated strictly from recorded database entries: `(Days Present ÷ Total Recorded Attendance Days) × 100`.
2. **Students Directory, Create Student & Branded PDF Report:**
   - **List & Search:** Calls `GET /api/students` with live search (roll number or name) and class filter (`Class 1`–`Class 10`).
   - **Create Student:** Clicking **+ Add Student** opens a form (`POST /api/students`) that saves the new student, initial fee record, and any configured custom fields directly into SQLite—making them immediately visible in the Students table and Parent Fee-Status lookup.
   - **Download Branded PDF Report:** Clicking **Download PDF** on any student row calls `GET /api/students/<roll_number>/report-pdf` to generate an **Al-Noor Public School** branded A4 PDF summarizing the student's profile, custom fields, overall attendance standing, fee summary, monthly fee table, and recent attendance log.
3. **Attendance Register:**
   - **View & Filter:** Calls `GET /api/attendance` to filter entries by student search, class, or date and shows the filtered attendance percentage.
   - **Mark Attendance:** Staff enters a Roll Number, Date, and Status (`Present` or `Absent`) and submits `POST /api/attendance`. Python validates the date/status and SQLite enforces `UNIQUE (student_id, attendance_date)` to prevent duplicate attendance for the same student on the same date.
4. **Fee Ledger:**
   - **Filter & Totals:** Calls `GET /api/fees` with class, month, status (`Paid`, `Pending`, `Unpaid`), and search filters, displaying recalculated Assigned, Paid, and Unpaid totals.
   - **Update Payment:** Clicking **Update Paid** opens a modal to enter a new paid amount; Python validates `0 <= paid_amount <= fee_amount` via `PATCH /api/fees/<id>`, updates `payment_status`, and recalculates unpaid totals immediately.
5. **Settings (Custom Fields & Password Security):**
   - **Custom Student Fields:** Staff can add (`POST /api/settings/custom-fields`) or remove (`DELETE /api/settings/custom-fields/<id>`) custom fields (Text, Phone, Number, Date, Required/Optional) for the student registration flow and PDF reports.
   - **Change Admin Password:** Staff can update the hashed administrator password stored in SQLite via `POST /api/settings/password`.

---

## Local Setup & Running the Demo

### 1. Install Python Dependencies
```bash
cd al-noor-school-records
pip install -r backend/requirements.txt
```

### 2. Seed the 50 Dummy Student Records
```bash
python -m backend.database.seed
```
This initializes `data/school.db` with **50 students** (`AN-101` to `AN-1005`), **150 fee records** (3 months per student), and **500 attendance records** (10 dates per student).

### 3. Run the Application Locally
```bash
python -m backend.api.index
```
Open `http://127.0.0.1:5000` in your browser.  
*(The Flask server serves both the `/api/*` endpoints and the ES-module frontend directly, so it runs smoothly even on lab PCs without Node.js.)*

#### Optional: Vite Frontend Dev Server (if Node.js is installed)
```bash
cd frontend
npm install
npm run dev
```
Vite runs on `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:5000`.

### 4. Run the 10 Proposal Test Cases
```bash
python -m pytest -v
```

---

## Deployment Notes & Vercel Storage Limitation

`vercel.json` configures the Vite static frontend and the Python Flask serverless API (`backend/api/index.py`).

> **Important Platform Limitation:** Vercel serverless functions run on an **ephemeral filesystem**. Writes to SQLite in serverless `/tmp` do **not** persist reliably across cold starts or concurrent instances.  
> - Use **local SQLite (`data/school.db`)** as the academic baseline for demonstration and grading.  
> - If persistent cloud writes are required beyond the academic demo, configure a managed persistent database service and obtain instructor approval.

---

## Academic Scope & Disclaimer

- Uses **50 dummy student records** only — no real student data.
- The **Role Switcher** (`Parent View` / `Staff Demo`) separates demo screens for presentation purposes and does **not** constitute production authentication.
- Excludes online payment gateways, native mobile apps, and unrelated ERP modules as specified in the proposal.
