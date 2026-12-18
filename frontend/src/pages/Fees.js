import { renderDataTable } from "../components/DataTable.js";
import { renderLoadingState } from "../components/LoadingState.js";
import { renderSearchBar } from "../components/SearchBar.js";
import { renderStatusBadge } from "../components/StatusBadge.js";
import { api } from "../services/api.js";
import {
  escapeHtml,
  formatCurrency,
  validatePaidAmountInput
} from "../utils/validators.js";

export function createFeesPage({ onOfflineError, onAuthRequired }) {
  const state = {
    loading: true,
    error: "",
    className: "All",
    feeMonth: "All",
    status: "All",
    search: "",
    records: [],
    classes: [],
    months: [],
    summary: { total_assigned: 0, total_paid: 0, total_unpaid: 0 },
    editingFee: null,
    editPaidInput: "",
    editError: "",
    savingEdit: false
  };

  async function fetchFees(container) {
    state.loading = true;
    state.error = "";
    render(container);

    try {
      const data = await api.getFees({
        className: state.className,
        feeMonth: state.feeMonth,
        status: state.status,
        search: state.search
      });
      state.records = data.records || [];
      state.summary = data.summary || state.summary;
      if (data.classes?.length) state.classes = data.classes;
      if (data.months?.length) state.months = data.months;
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.error = err.message || "Unable to load fee records.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
    } finally {
      state.loading = false;
      render(container);
    }
  }

  async function savePaymentEdit(container) {
    if (!state.editingFee) return;
    const check = validatePaidAmountInput(state.editPaidInput, state.editingFee.fee_amount);
    if (!check.valid) {
      state.editError = check.error;
      render(container);
      return;
    }

    state.savingEdit = true;
    state.editError = "";
    render(container);

    try {
      await api.updateFeePayment(state.editingFee.id, check.value);
      state.editingFee = null;
      await fetchFees(container);
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.editError = err.message || "Unable to update fee record.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
      state.savingEdit = false;
      render(container);
    } finally {
      state.savingEdit = false;
    }
  }

  function renderModal() {
    if (!state.editingFee) return "";
    const rec = state.editingFee;
    return `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="fee-modal-title">
        <div class="modal-card fade-in">
          <h2 id="fee-modal-title" class="card-title">Update Fee Payment</h2>
          <p class="card-subtitle" style="margin-top:4px;">
            ${escapeHtml(rec.full_name)} (${escapeHtml(rec.roll_number)}) • ${escapeHtml(
      rec.fee_month
    )}
          </p>

          <form id="fee-edit-form" style="margin-top:16px;" novalidate>
            <div class="field-group" style="margin-bottom:12px;">
              <span class="field-label">Assigned Fee Amount</span>
              <strong>${escapeHtml(formatCurrency(rec.fee_amount))}</strong>
            </div>

            <div class="field-group">
              <label for="fee-paid-input" class="field-label">Paid Amount (PKR)</label>
              <input
                id="fee-paid-input"
                type="number"
                step="0.01"
                min="0"
                max="${escapeHtml(rec.fee_amount)}"
                class="input"
                value="${escapeHtml(state.editPaidInput)}"
              />
            </div>

            ${
              state.editError
                ? `<div class="alert alert-error" role="alert">${escapeHtml(state.editError)}</div>`
                : ""
            }

            <div class="modal-actions">
              <button type="button" id="cancel-fee-edit" class="btn btn-secondary">Cancel</button>
              <button type="submit" class="btn btn-primary" ${state.savingEdit ? "disabled" : ""}>
                ${state.savingEdit ? "Updating..." : "Save & Recalculate"}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;
  }

  function render(container) {
    const classOptions = ["All", ...state.classes]
      .map(
        (cls) =>
          `<option value="${escapeHtml(cls)}" ${
            state.className === cls ? "selected" : ""
          }>${cls === "All" ? "All Classes" : escapeHtml(cls)}</option>`
      )
      .join("");

    const monthOptions = ["All", ...state.months]
      .map(
        (m) =>
          `<option value="${escapeHtml(m)}" ${
            state.feeMonth === m ? "selected" : ""
          }>${m === "All" ? "All Months" : escapeHtml(m)}</option>`
      )
      .join("");

    const statusOptions = ["All", "Paid", "Pending", "Unpaid"]
      .map(
        (st) =>
          `<option value="${escapeHtml(st)}" ${
            state.status === st ? "selected" : ""
          }>${st === "All" ? "All Statuses" : escapeHtml(st)}</option>`
      )
      .join("");

    const columns = [
      {
        key: "roll_number",
        label: "Roll No.",
        render: (r) => `<span class="roll-pill">${escapeHtml(r.roll_number)}</span>`
      },
      { key: "full_name", label: "Student" },
      { key: "class_name", label: "Class" },
      { key: "fee_month", label: "Month" },
      {
        key: "fee_amount",
        label: "Assigned",
        numeric: true,
        render: (r) => formatCurrency(r.fee_amount)
      },
      {
        key: "paid_amount",
        label: "Paid",
        numeric: true,
        render: (r) => formatCurrency(r.paid_amount)
      },
      {
        key: "outstanding_amount",
        label: "Unpaid",
        numeric: true,
        render: (r) => `<strong>${escapeHtml(formatCurrency(r.outstanding_amount))}</strong>`
      },
      {
        key: "payment_status",
        label: "Status",
        render: (r) => renderStatusBadge(r.payment_status)
      },
      {
        key: "actions",
        label: "Action",
        render: (r) =>
          `<button type="button" class="btn btn-secondary btn-sm" data-edit-fee-id="${escapeHtml(
            r.id
          )}">Update Paid</button>`
      }
    ];

    container.innerHTML = `
      <div class="fade-in">
        <section class="card">
          <div class="card-header">
            <div>
              <h1 class="card-title">Fee Ledger &amp; Unpaid Totals</h1>
              <p class="card-subtitle">
                Totals update automatically whenever a payment record changes.
              </p>
            </div>
          </div>

          <div class="parent-summary-grid">
            <div class="mini-metric">
              <div class="mini-metric-label">Filtered Assigned Fees</div>
              <div class="mini-metric-value tabular-nums">${escapeHtml(
                formatCurrency(state.summary.total_assigned)
              )}</div>
            </div>
            <div class="mini-metric">
              <div class="mini-metric-label">Filtered Paid Amount</div>
              <div class="mini-metric-value tabular-nums" style="color:var(--color-success-text);">
                ${escapeHtml(formatCurrency(state.summary.total_paid))}
              </div>
            </div>
            <div class="mini-metric">
              <div class="mini-metric-label">Filtered Unpaid Total</div>
              <div class="mini-metric-value tabular-nums" style="color:var(--color-danger-text);">
                ${escapeHtml(formatCurrency(state.summary.total_unpaid))}
              </div>
            </div>
          </div>

          <form id="fee-filter-form" class="filter-bar">
            ${renderSearchBar({
              id: "fee-search-input",
              value: state.search,
              placeholder: "Search by Roll No. or name...",
              ariaLabel: "Filter fee records"
            })}
            <select id="fee-class-filter" class="select" aria-label="Filter by class">
              ${classOptions}
            </select>
            <select id="fee-month-filter" class="select" aria-label="Filter by month">
              ${monthOptions}
            </select>
            <select id="fee-status-filter" class="select" aria-label="Filter by status">
              ${statusOptions}
            </select>
            <button type="submit" class="btn btn-primary">Filter</button>
          </form>

          ${
            state.error
              ? `<div class="alert alert-error">${escapeHtml(state.error)}</div>`
              : state.loading
              ? renderLoadingState("Loading fee ledger...")
              : renderDataTable({
                  columns,
                  rows: state.records,
                  emptyMessage: "No fee records match the selected filters."
                })
          }
        </section>
      </div>
      ${renderModal()}
    `;

    const filterForm = container.querySelector("#fee-filter-form");
    const classFilter = container.querySelector("#fee-class-filter");
    const monthFilter = container.querySelector("#fee-month-filter");
    const statusFilter = container.querySelector("#fee-status-filter");

    const applyFilters = () => {
      state.search = container.querySelector("#fee-search-input")?.value.trim() || "";
      state.className = classFilter?.value || "All";
      state.feeMonth = monthFilter?.value || "All";
      state.status = statusFilter?.value || "All";
      fetchFees(container);
    };

    filterForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      applyFilters();
    });
    classFilter?.addEventListener("change", applyFilters);
    monthFilter?.addEventListener("change", applyFilters);
    statusFilter?.addEventListener("change", applyFilters);

    container.querySelectorAll("[data-edit-fee-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const feeId = Number(btn.getAttribute("data-edit-fee-id"));
        const match = state.records.find((r) => r.id === feeId);
        if (match) {
          state.editingFee = match;
          state.editPaidInput = String(match.paid_amount);
          state.editError = "";
          render(container);
        }
      });
    });

    container.querySelector("#cancel-fee-edit")?.addEventListener("click", () => {
      state.editingFee = null;
      state.editError = "";
      render(container);
    });

    container.querySelector("#fee-edit-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.editPaidInput = container.querySelector("#fee-paid-input")?.value ?? "";
      savePaymentEdit(container);
    });
  }

  return {
    mount(container) {
      fetchFees(container);
    }
  };
}
