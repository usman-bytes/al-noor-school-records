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
