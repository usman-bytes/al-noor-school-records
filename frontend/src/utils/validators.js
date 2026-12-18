/**
 * Frontend input validation and formatting helpers.
 */

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return `PKR ${num.toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })}`;
}

export function validateRollNumberInput(rawValue) {
  const trimmed = String(rawValue ?? "").trim();
  if (!trimmed) {
    return { valid: false, value: "", error: "Please enter a student roll number (e.g., AN-101)." };
  }
  if (!/^[A-Za-z0-9-]{2,20}$/.test(trimmed)) {
    return {
      valid: false,
      value: trimmed,
      error: "Roll number should be 2-20 characters using letters, numbers, or hyphens."
    };
  }
  return { valid: true, value: trimmed.toUpperCase(), error: "" };
}

export function validatePaidAmountInput(rawPaid, feeAmount) {
  if (rawPaid === "" || rawPaid === null || rawPaid === undefined) {
    return { valid: false, value: 0, error: "Please enter a valid paid amount." };
  }
  const paid = Number(rawPaid);
  const fee = Number(feeAmount);
  if (!Number.isFinite(paid)) {
    return { valid: false, value: 0, error: "Paid amount must be a valid number." };
  }
  if (paid < 0) {
    return { valid: false, value: 0, error: "Paid amount cannot be negative." };
  }
  if (paid > fee) {
    return {
      valid: false,
      value: 0,
      error: `Paid amount cannot exceed the assigned fee (${formatCurrency(fee)}).`
    };
  }
  return { valid: true, value: Math.round(paid * 100) / 100, error: "" };
}
