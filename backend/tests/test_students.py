"""Test Cases 1-4: Dummy dataset seeding and roll-number search validation."""


def test_tc01_seed_50_dummy_students(staff_client):
    """TC-01: Load or seed the 50 dummy student records."""
    res = staff_client.get("/api/students")
    assert res.status_code == 200
    data = res.get_json()
    assert data["ok"] is True
    assert data["count"] == 50
    assert len(data["students"]) == 50


def test_tc02_search_valid_roll_number(client):
    """TC-02: Parent searches a valid roll number (case-insensitive & trimmed)."""
    res = client.get("/api/parent/fee-status?roll_number=%20an-101%20")
    assert res.status_code == 200
    data = res.get_json()
    assert data["ok"] is True
    assert data["student"]["roll_number"] == "AN-101"
    assert data["student"]["full_name"] == "Ayesha Khan"
    assert data["student"]["class_name"] == "Class 1"


def test_tc03_search_invalid_roll_number(client):
    """TC-03: Search an unknown roll number returns friendly not-found message."""
    res = client.get("/api/parent/fee-status?roll_number=AN-9999")
    assert res.status_code == 404
    data = res.get_json()
    assert data["ok"] is False
    assert (
        data["error"]
        == "Student record not found. Please check the roll number and try again."
    )


def test_tc04_reject_empty_roll_number(client):
    """TC-04: Reject empty or whitespace-only roll number input."""
    for bad in ("", "   "):
        res = client.get(f"/api/parent/fee-status?roll_number={bad}")
        assert res.status_code == 400
        data = res.get_json()
        assert data["ok"] is False
        assert "empty" in data["error"].lower() or "required" in data["error"].lower()
