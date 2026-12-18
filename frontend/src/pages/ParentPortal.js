import { renderDataTable } from "../components/DataTable.js";
import { renderLoadingState } from "../components/LoadingState.js";
import { renderStatusBadge } from "../components/StatusBadge.js";
import { api } from "../services/api.js";
import {
  escapeHtml,
  formatCurrency,
  validateRollNumberInput
} from "../utils/validators.js";

const SAMPLE_ROLLS = ["AN-101", "AN-105", "AN-402", "AN-703", "AN-1001"];

export function createParentPortalPage({ onOfflineError }) {
  const state = {
    rollInput: "",
    loading: false,
    error: "",
    result: null
  };

  async function performLookup(rawRoll, container) {
    const check = validateRollNumberInput(rawRoll);
    state.rollInput = String(rawRoll ?? "");
    if (!check.valid) {
      state.error = check.error;
      state.result = null;
      render(container);
      return;
    }

    state.loading = true;
    state.error = "";
    render(container);

    try {
      const data = await api.getParentFeeStatus(check.value);
      state.result = data;
      state.error = "";
    } catch (err) {
      state.result = null;
      state.error = err.message || "Unable to fetch fee status.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
    } finally {
      state.loading = false;
      render(container);
    }
  }

  function renderResultSection() {
    if (state.loading) {
      return `<section class="card">${renderLoadingState("Checking student fee ledger...")}</section>`;
    }
    if (!state.result) {
      return "";
    }

    const { student, overall_status, fee_summary, records, attendance_summary } = state.result;
    const attPct = attendance_summary ? attendance_summary.attendance_percentage : 0;
    const attPresent = attendance_summary ? attendance_summary.present_days : 0;
    const attTotal = attendance_summary ? attendance_summary.total_recorded_days : 0;
    const columns = [
      { key: "fee_month", label: "Fee Month" },
      { key: "due_date", label: "Due Date" },
      {
        key: "fee_amount",
        label: "Assigned Fee",
        numeric: true,
        render: (r) => formatCurrency(r.fee_amount)
      },
      {
        key: "paid_amount",
        label: "Amount Paid",
        numeric: true,
        render: (r) => formatCurrency(r.paid_amount)
      },
      {
        key: "outstanding_amount",
        label: "Outstanding",
        numeric: true,
        render: (r) => `<strong>${escapeHtml(formatCurrency(r.outstanding_amount))}</strong>`
      },
      {
        key: "payment_status",
        label: "Status",
        render: (r) => renderStatusBadge(r.payment_status)
      }
    ];

    return `
      <section class="card fade-in" aria-live="polite">
        <div class="student-profile-header">
          <div>
            <span class="roll-pill">${escapeHtml(student.roll_number)}</span>
            <h2 class="card-title" style="margin-top: 8px;">${escapeHtml(student.full_name)}</h2>
            <p class="card-subtitle">
              ${escapeHtml(student.class_name)} • Section ${escapeHtml(student.section)}
            </p>
          </div>
          <div>${renderStatusBadge(overall_status)}</div>
        </div>

        <div class="parent-summary-grid" style="grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));">
          <div class="mini-metric">
            <div class="mini-metric-label">Total Assigned Fees</div>
            <div class="mini-metric-value tabular-nums">${escapeHtml(
              formatCurrency(fee_summary.total_assigned)
            )}</div>
          </div>
          <div class="mini-metric">
            <div class="mini-metric-label">Total Paid</div>
            <div class="mini-metric-value tabular-nums" style="color: var(--color-success-text);">
              ${escapeHtml(formatCurrency(fee_summary.total_paid))}
            </div>
          </div>
          <div class="mini-metric">
            <div class="mini-metric-label">Outstanding Balance</div>
            <div class="mini-metric-value tabular-nums" style="color: ${
              fee_summary.total_unpaid > 0
                ? "var(--color-danger-text)"
                : "var(--color-success-text)"
            };">
              ${escapeHtml(formatCurrency(fee_summary.total_unpaid))}
            </div>
          </div>
          <div class="mini-metric">
            <div class="mini-metric-label">Attendance Status</div>
            <div class="mini-metric-value tabular-nums" style="color: var(--color-primary-dark);">
              ${escapeHtml(attPct)}%
            </div>
            <div style="font-size:0.75rem;color:var(--color-text-subtle);margin-top:2px;">
              ${escapeHtml(attPresent)} / ${escapeHtml(attTotal)} recorded days
            </div>
          </div>
        </div>

        ${renderDataTable({
          columns,
          rows: records,
          emptyMessage: "No fee records found for this student."
        })}

        <p class="card-subtitle" style="margin-top: 12px;">
          Note: This portal displays fee status for academic demonstration only. Fee payments are recorded at the school office.
        </p>
      </section>
    `;
  }

  function render(container) {
    const chipsHtml = SAMPLE_ROLLS.map(
      (roll) =>
        `<button type="button" class="chip-btn" data-sample-roll="${escapeHtml(roll)}">${escapeHtml(
          roll
        )}</button>`
    ).join("");

    container.innerHTML = `
      <div class="parent-lookup-shell fade-in">
        <section class="hero-banner">
          <div>
            <div class="hero-eyebrow">Parent Fee-Status Portal</div>
            <h1 class="hero-title">Check Student Fee Status Online</h1>
            <p class="hero-subtitle">
              Enter your child's roll number to view monthly fee records, paid amounts, and any outstanding balance without visiting the school office.
            </p>
          </div>
          <div class="hero-badge">
            <strong>50 Dummy Records</strong><br />
            <span>Roll Nos: AN-101 to AN-1005</span>
          </div>
        </section>

        <section class="card">
          <h2 class="card-title">Roll Number Lookup</h2>
          <p class="card-subtitle">
            Enter a student roll number (letters, numbers, or hyphen, e.g., AN-101).
          </p>

          <form id="parent-lookup-form" class="lookup-form" novalidate>
            <label for="parent-roll-input" class="sr-only">Student Roll Number</label>
            <input
              id="parent-roll-input"
              type="text"
              class="input"
              value="${escapeHtml(state.rollInput)}"
              placeholder="Enter Roll Number (e.g., AN-101)"
              autocomplete="off"
            />
            <button type="submit" class="btn btn-primary" ${state.loading ? "disabled" : ""}>
              ${state.loading ? "Checking..." : "Check Fee Status"}
            </button>
          </form>

          <div class="sample-chips">
            <span>Quick demo samples:</span>
            ${chipsHtml}
          </div>

          ${
            state.error
              ? `<div class="alert alert-error" role="alert">${escapeHtml(state.error)}</div>`
              : ""
          }
        </section>

        ${renderResultSection()}
      </div>
    `;

    const form = container.querySelector("#parent-lookup-form");
    const input = container.querySelector("#parent-roll-input");
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      performLookup(input?.value || "", container);
    });

    container.querySelectorAll("[data-sample-roll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const roll = btn.getAttribute("data-sample-roll") || "";
        performLookup(roll, container);
      });
    });
  }

  return {
    mount(container) {
      render(container);
    }
  };
}
