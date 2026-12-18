# Test Cases & Verification Evidence (Week 14)

All 10 proposal test cases are automated via `pytest` in `backend/tests/` against an isolated temporary SQLite database.

**Command Executed:** `python -m pytest -v`  
**Result:** 11 passed in 1.82s (0 failed, 0 skipped)

| ID | Test Case | Expected Result | Actual Result | Status | Test Function |
| :--- | :--- | :--- | :--- | :--- | :--- |
| TC-01 | Load or seed 50 dummy student records | Exactly 50 dummy student records returned | `count == 50` returned from `/api/students` | Pass | `test_tc01_seed_50_dummy_students` |
| TC-02 | Search a valid roll number | Matching student record (`AN-101`, `Ayesha Khan`) returned | HTTP 200 with trimmed/case-insensitive match | Pass | `test_tc02_search_valid_roll_number` |
| TC-03 | Search an invalid roll number | Friendly not-found error returned | HTTP 404: `"Student record not found. Please check the roll number and try again."` | Pass | `test_tc03_search_invalid_roll_number` |
| TC-04 | Reject empty roll number input | HTTP 400 validation error | Empty & whitespace-only inputs rejected with HTTP 400 | Pass | `test_tc04_reject_empty_roll_number` |
| TC-05 | Retrieve a student's fee records | All 3 monthly fee records retrieved | 3 records (`September 2026`–`November 2026`) returned | Pass | `test_tc05_retrieve_student_fee_records` |
| TC-06 | Calculate unpaid fee total correctly | `Outstanding = Assigned - Paid`; updates on payment | `7500 - 2500 = 5000`; updates to `2500` after paying Oct `2500` | Pass | `test_tc06_calculate_unpaid_fee_total_and_update` |
| TC-07 | Calculate attendance percentage correctly | `(Present / Recorded) * 100` | `9/10 -> 90.0`, `7/8 -> 87.5`, `0/0 -> 0.0` | Pass | `test_tc07_calculate_attendance_percentage` |
| TC-08 | Calculate class-wise attendance % from actual DB rows | Matches SQL counts for all 10 classes | All 10 classes match direct SQLite sums | Pass | `test_tc08_class_wise_attendance_from_actual_records` |
| TC-09 | Prevent duplicate attendance for same student/date | Second insert for same student & date rejected | First `201`, duplicate `409 Conflict` | Pass | `test_tc09_prevent_duplicate_attendance_same_student_and_date` |
| TC-10 | Validate incorrect fee or attendance input | Negative/overpaid fee & bad status/date/roll rejected | All invalid inputs rejected with HTTP 400 | Pass | `test_tc10a_validate_incorrect_fee_input`, `test_tc10b_validate_incorrect_attendance_input` |
