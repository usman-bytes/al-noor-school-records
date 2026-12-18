"""Tests for staff-only authentication, creating students, settings custom fields, password change, and branded PDF report."""


def test_staff_endpoints_require_authentication(client):
    """Staff-only routes return 401 when unauthenticated, while Parent Portal remains public."""
    for path in ("/api/summary", "/api/students", "/api/fees", "/api/settings/custom-fields"):
        res = client.get(path)
        assert res.status_code == 401
        assert res.get_json()["auth_required"] is True

    parent_res = client.get("/api/parent/fee-status?roll_number=AN-101")
    assert parent_res.status_code == 200


def test_staff_login_rejects_bad_password(client):
    """Invalid staff credentials return 401."""
    res = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "wrong-password"},
    )
    assert res.status_code == 401
    assert res.get_json()["ok"] is False


def test_settings_custom_field_and_create_student_flow(client, staff_client):
    """Staff can add custom fields in Settings, create a student in SQLite, and see them in list & Parent lookup."""
    cf_res = staff_client.post(
        "/api/settings/custom-fields",
        json={"field_label": "Emergency Note", "field_type": "text", "is_required": True},
    )
    assert cf_res.status_code == 201
    field_key = cf_res.get_json()["field"]["field_key"]
    assert field_key == "emergency_note"

    # Missing required custom field is rejected
    missing_req = staff_client.post(
        "/api/students",
        json={
            "roll_number": "AN-1101",
            "full_name": "Zaid Tariq",
            "class_name": "Class 5",
            "section": "A",
            "custom_fields": {},
        },
    )
    assert missing_req.status_code == 400

    # Creating student with custom fields succeeds and stores in SQLite
    created = staff_client.post(
        "/api/students",
        json={
            "roll_number": "AN-1101",
            "full_name": "Zaid Tariq",
            "class_name": "Class 5",
            "section": "B",
            "monthly_fee": 3200,
            "paid_amount": 1200,
            "custom_fields": {
                "guardian_name": "Tariq Mahmood",
                "emergency_note": "Asthma inhaler",
            },
        },
    )
    assert created.status_code == 201
    student_data = created.get_json()["student"]
    assert student_data["roll_number"] == "AN-1101"
    assert student_data["outstanding_fees"] == 2000.0

    # Immediately visible in Staff Student list
    list_res = staff_client.get("/api/students?search=AN-1101")
    assert list_res.status_code == 200
    assert list_res.get_json()["count"] == 1

    # Immediately visible in Parent Fee-Status lookup
    parent_res = client.get("/api/parent/fee-status?roll_number=AN-1101")
    assert parent_res.status_code == 200
    assert parent_res.get_json()["fee_summary"]["total_unpaid"] == 2000.0


def test_staff_change_password_from_settings(client):
    """Staff admin can change password from Settings and must authenticate with the new password."""
    login1 = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "alnoor2026"},
    )
    assert login1.status_code == 200

    change_res = client.post(
        "/api/settings/password",
        json={
            "current_password": "alnoor2026",
            "new_password": "newpass2026",
            "confirm_password": "newpass2026",
        },
    )
    assert change_res.status_code == 200

    client.post("/api/auth/logout")

    old_login = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "alnoor2026"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "newpass2026"},
    )
    assert new_login.status_code == 200


def test_generate_branded_student_performance_pdf(staff_client):
    """Staff can download a valid branded PDF performance report for a single student."""
    res = staff_client.get("/api/students/AN-101/report-pdf")
    assert res.status_code == 200
    assert res.mimetype == "application/pdf"
    assert "Al-Noor_Report_AN-101.pdf" in res.headers.get("Content-Disposition", "")
    assert res.data.startswith(b"%PDF-")
    assert len(res.data) > 1500
