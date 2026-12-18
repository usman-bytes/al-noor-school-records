"""Test Cases 5, 6, and 10 (Fee validation): Fee lookup, totals, and input checks."""

from backend.calculations.fee_calculator import calculate_outstanding_fee


def test_tc05_retrieve_student_fee_records(client):
    """TC-05: Retrieve a student's fee records linked to Students table."""
    res = client.get("/api/parent/fee-status?roll_number=AN-101")
    assert res.status_code == 200
    data = res.get_json()
    assert len(data["records"]) == 3
    months = [r["fee_month"] for r in data["records"]]
    assert months == ["September 2026", "October 2026", "November 2026"]


def test_tc06_calculate_unpaid_fee_total_and_update(client):
    """TC-06: Calculate unpaid fee total correctly and recalculate on payment update."""
    # Formula check: Outstanding Fee = Total Assigned Fees - Total Paid Fees
    assert calculate_outstanding_fee(7500.0, 2500.0) == 5000.0

    # Student AN-101: Class 1 (2500/month x 3 = 7500).
    # Seeded idx=0: Sep=2500 (Paid), Oct=0 (Unpaid), Nov=0 (Unpaid) -> Outstanding = 5000
    before = client.get("/api/parent/fee-status?roll_number=AN-101").get_json()
    assert before["fee_summary"]["total_assigned"] == 7500.0
    assert before["fee_summary"]["total_paid"] == 2500.0
    assert before["fee_summary"]["total_unpaid"] == 5000.0

    # Pay October fee in full (2500)
    oct_fee = next(r for r in before["records"] if r["fee_month"] == "October 2026")
    patch_res = client.patch(f"/api/fees/{oct_fee['id']}", json={"paid_amount": 2500})
    assert patch_res.status_code == 200
    assert patch_res.get_json()["record"]["payment_status"] == "Paid"

    after = client.get("/api/parent/fee-status?roll_number=AN-101").get_json()
    assert after["fee_summary"]["total_paid"] == 5000.0
    assert after["fee_summary"]["total_unpaid"] == 2500.0


def test_tc10a_validate_incorrect_fee_input(client):
    """TC-10 (Fees): Reject negative, non-numeric, and overpaid fee values."""
    before = client.get("/api/parent/fee-status?roll_number=AN-101").get_json()
    fee_id = before["records"][0]["id"]
    assigned = before["records"][0]["fee_amount"]

    for invalid_value in (-100, "not-a-number", assigned + 500, None):
        res = client.patch(f"/api/fees/{fee_id}", json={"paid_amount": invalid_value})
        assert res.status_code == 400
        assert res.get_json()["ok"] is False
