"""Fee calculation helpers following PRD formulas."""

from typing import Iterable, Mapping


def calculate_outstanding_fee(total_assigned: float, total_paid: float) -> float:
    """Compute Outstanding Fee = Total Assigned Fees - Total Paid Fees."""
    outstanding = round(float(total_assigned) - float(total_paid), 2)
    return max(0.0, outstanding)


def derive_payment_status(fee_amount: float, paid_amount: float) -> str:
    """Derive Paid, Pending, or Unpaid status from assigned and paid amounts."""
    fee_val = round(float(fee_amount), 2)
    paid_val = round(float(paid_amount), 2)
    if paid_val >= fee_val:
        return "Paid"
    if paid_val <= 0:
        return "Unpaid"
    return "Pending"


def summarize_fee_records(records: Iterable[Mapping[str, object]]) -> dict[str, object]:
    """Aggregate assigned, paid, and unpaid fee totals across fee rows."""
    total_assigned = 0.0
    total_paid = 0.0
    paid_count = 0
    pending_count = 0
    unpaid_count = 0

    for row in records:
        fee_val = float(row["fee_amount"])
        paid_val = float(row["paid_amount"])
        status = str(row.get("payment_status") or derive_payment_status(fee_val, paid_val))
        total_assigned += fee_val
        total_paid += paid_val
        if status == "Paid":
            paid_count += 1
        elif status == "Pending":
            pending_count += 1
        else:
            unpaid_count += 1

    total_assigned = round(total_assigned, 2)
    total_paid = round(total_paid, 2)
    total_unpaid = calculate_outstanding_fee(total_assigned, total_paid)

    return {
        "total_assigned": total_assigned,
        "total_paid": total_paid,
        "total_unpaid": total_unpaid,
        "paid_count": paid_count,
        "pending_count": pending_count,
        "unpaid_count": unpaid_count,
    }
