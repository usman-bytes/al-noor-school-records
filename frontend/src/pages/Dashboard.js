import { renderDataTable } from "../components/DataTable.js";
import { renderLoadingState } from "../components/LoadingState.js";
import { renderStatCard } from "../components/StatCard.js";
import { api } from "../services/api.js";
import { escapeHtml, formatCurrency } from "../utils/validators.js";

const STAT_ICONS = {
  students: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>`,
  attendance: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`,
  paid: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
  unpaid: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
};

export function createDashboardPage({ onOfflineError, onAuthRequired, onNavigate }) {
  const state = {
    loading: true,
    error: "",
    data: null
  };

  async function loadSummary(container) {
    state.loading = true;
    state.error = "";
    render(container);

    try {
      state.data = await api.getSummary();
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.error = err.message || "Unable to load summary data.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
    } finally {
      state.loading = false;
      render(container);
    }
  }

  function render(container) {
    if (state.loading) {
      container.innerHTML = renderLoadingState("Loading school summary & calculations...");
      return;
    }

    if (state.error || !state.data) {
      container.innerHTML = `
        <section class="card">
          <div class="alert alert-error">${escapeHtml(
            state.error || "Could not load dashboard summary."
          )}</div>
          <button type="button" id="retry-summary-btn" class="btn btn-primary" style="margin-top: 12px;">
            Retry
          </button>
        </section>
      `;
      container
        .querySelector("#retry-summary-btn")
        ?.addEventListener("click", () => loadSummary(container));
      return;
    }

    const { total_students, fee_summary, attendance_summary, class_attendance } = state.data;

    const classColumns = [
      { key: "class_name", label: "Class" },
      { key: "student_count", label: "Students", numeric: true },
      { key: "present_days", label: "Present Days", numeric: true },
      { key: "absent_days", label: "Absent Days", numeric: true },
      { key: "total_recorded_days", label: "Recorded Days", numeric: true },
      {
        key: "attendance_percentage",
        label: "Attendance %",
        numeric: true,
        render: (row) => `
          <div style="display:flex;align-items:center;gap:10px;justify-content:flex-end;">
            <div class="progress-track" aria-hidden="true">
              <div class="progress-fill" style="width:${Math.min(
                100,
                Number(row.attendance_percentage || 0)
              )}%;"></div>
            </div>
            <strong>${escapeHtml(row.attendance_percentage)}%</strong>
          </div>
        `
      }
    ];

    container.innerHTML = `
      <div class="fade-in">
        <section class="hero-banner">
          <div>
            <div class="hero-eyebrow">Staff / Admin Demo Overview</div>
            <h1 class="hero-title">Al-Noor Public School Digital Ledger</h1>
            <p class="hero-subtitle">
              Automated unpaid fee totals and class-wise attendance percentages calculated by Python from SQLite records.
            </p>
          </div>
          <div class="hero-badge">
            <strong>${escapeHtml(total_students)} Sample Students</strong><br />
            <span>${escapeHtml(attendance_summary.total_recorded_days)} Attendance Entries</span>
          </div>
        </section>

        <section class="stats-grid" aria-label="School Key Metrics">
          ${renderStatCard({
            label: "Total Sample Students",
            value: String(total_students),
            caption: "Dummy academic dataset (Class 1–10)",
            iconSvg: STAT_ICONS.students,
            featured: true
          })}
          ${renderStatCard({
            label: "Overall Attendance %",
            value: `${attendance_summary.attendance_percentage}%`,
            caption: `${attendance_summary.present_days} present / ${attendance_summary.total_recorded_days} recorded days`,
            iconSvg: STAT_ICONS.attendance
          })}
          ${renderStatCard({
            label: "Total Fees Collected",
            value: formatCurrency(fee_summary.total_paid),
            caption: `Out of ${formatCurrency(fee_summary.total_assigned)} assigned`,
            iconSvg: STAT_ICONS.paid
          })}
          ${renderStatCard({
            label: "Total Unpaid / Outstanding",
            value: formatCurrency(fee_summary.total_unpaid),
            caption: `${fee_summary.unpaid_count} unpaid & ${fee_summary.pending_count} pending records`,
            iconSvg: STAT_ICONS.unpaid
          })}
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Class-Wise Attendance Percentage</h2>
              <p class="card-subtitle">
                Calculated from actual recorded database entries: (Days Present &divide; Total Recorded Attendance Days) &times; 100.
              </p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" data-quick-nav="attendance">
                Open Attendance Register
              </button>
              <button type="button" class="btn btn-primary btn-sm" data-quick-nav="fees">
                Manage Fee Ledger
              </button>
            </div>
          </div>
          ${renderDataTable({
            columns: classColumns,
            rows: class_attendance,
            emptyMessage: "No class attendance records available."
          })}
        </section>
      </div>
    `;

    container.querySelectorAll("[data-quick-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-quick-nav");
        if (target && onNavigate) onNavigate(target);
      });
    });
  }

  return {
    mount(container) {
      loadSummary(container);
    }
  };
}
