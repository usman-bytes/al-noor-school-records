# System Flowchart & Architecture

## 1. Three-Part Architecture

```mermaid
flowchart LR
    UI["Web Page & PWA<br/>(HTML / CSS / JS)"] -->|HTTP JSON Request| API["Python Program<br/>(Flask API + Validation + Calculations)"]
    API -->|Parameterized SQL| DB[("SQLite Database<br/>Students, Fees, Attendance")]
    DB -->|Query Rows| API
    API -->|Structured JSON Response| UI
```

## 2. Parent Fee-Status Lookup Flow

```mermaid
flowchart TD
    A["Parent enters Roll Number (e.g., AN-101)"] --> B{"Frontend basic check:<br/>non-empty & valid chars?"}
    B -- No --> C["Show friendly validation message"]
    B -- Yes --> D["Send GET /api/parent/fee-status?roll_number=..."]
    D --> E["Python validates roll number"]
    E --> F["Query Students & Fees tables in SQLite"]
    F --> G{"Student found?"}
    G -- No --> H["Return 404: Student record not found.<br/>Please check the roll number and try again."]
    G -- Yes --> I["Calculate Assigned, Paid & Outstanding Total"]
    I --> J["Display Student Fee Summary Card & Monthly Ledger"]
```
