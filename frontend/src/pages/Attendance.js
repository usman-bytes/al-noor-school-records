import { renderDataTable } from "../components/DataTable.js";
import { renderLoadingState } from "../components/LoadingState.js";
import { renderSearchBar } from "../components/SearchBar.js";
import { renderStatusBadge } from "../components/StatusBadge.js";
import { api } from "../services/api.js";
import { escapeHtml, validateRollNumberInput } from "../utils/validators.js";

export function createAttendancePage({ onOfflineError, onAuthRequired }) {
  const state = {
    loading: true,
    submitting: false,
    error: "",
    feedback: "",
    feedbackType: "success",
    className: "All",
    date: "",
    search: "",
    records: [],
    classes: [],
    availableDates: [],
    summary: { present_days: 0, absent_days: 0, total_recorded_days: 0, attendance_percentage: 0 },
    formRoll: "",
    formDate: "2026-11-16",
    formStatus: "Present"
  };

  async function fetchAttendance(container) {
    state.loading = true;
    state.error = "";
    render(container);

    try {
      const data = await api.getAttendance({
        className: state.className,
        date: state.date,
        search: state.search
      });
      state.records = data.records || [];
      state.summary = data.summary || state.summary;
      if (data.classes?.length) state.classes = data.classes;
      if (data.available_dates?.length) state.availableDates = data.available_dates;
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.error = err.message || "Unable to load attendance records.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
    } finally {
      state.loading = false;
      render(container);
    }
  }

  async function submitNewAttendance(container) {
    const rollCheck = validateRollNumberInput(state.formRoll);
    if (!rollCheck.valid) {
      state.feedback = rollCheck.error;
      state.feedbackType = "error";
      render(container);
      return;
    }
    if (!state.formDate) {
      state.feedback = "Please select an attendance date.";
      state.feedbackType = "error";
      render(container);
      return;
    }

    state.submitting = true;
    state.feedback = "";
    render(container);

    try {
      const res = await api.recordAttendance({
        roll_number: rollCheck.value,
        attendance_date: state.formDate,
        status: state.formStatus
      });
      state.feedback = `Recorded ${res.record.status} for ${res.record.full_name} (${res.record.roll_number}) on ${res.record.attendance_date}.`;
      state.feedbackType = "success";
      state.formRoll = "";
      await fetchAttendance(container);
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.feedback = err.message || "Could not record attendance.";
      state.feedbackType = "error";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
      state.submitting = false;
      render(container);
    } finally {
      state.submitting = false;
    }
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

    const dateOptions = ["", ...state.availableDates]
      .map(
        (d) =>
          `<option value="${escapeHtml(d)}" ${state.date === d ? "selected" : ""}>${
            d === "" ? "All Recorded Dates" : escapeHtml(d)
          }</option>`
      )
      .join("");

    const columns = [
      { key: "attendance_date", label: "Date", numeric: true },
      {
        key: "roll_number",
        label: "Roll No.",
        render: (r) => `<span class="roll-pill">${escapeHtml(r.roll_number)}</span>`
      },
      { key: "full_name", label: "Student Name" },
      { key: "class_name", label: "Class" },
      { key: "section", label: "Section" },
      {
        key: "status",
        label: "Status",
        render: (r) => renderStatusBadge(r.status)
      }
    ];

    container.innerHTML = `
      <div class="fade-in">
        <section class="card">
          <div class="card-header">
            <div>
              <h1 class="card-title">Mark Student Attendance</h1>
              <p class="card-subtitle">
                Duplicate entries for the same student and date are automatically blocked.
              </p>
            </div>
          </div>

          <form id="attendance-entry-form" class="form-grid" novalidate>
            <div class="field-group">
              <label for="att-roll-input" class="field-label">Roll Number</label>
              <input
                id="att-roll-input"
                type="text"
                class="input"
                value="${escapeHtml(state.formRoll)}"
                placeholder="e.g., AN-101"
              />
            </div>
            <div class="field-group">
              <label for="att-date-input" class="field-label">Attendance Date</label>
              <input
                id="att-date-input"
                type="date"
                class="input"
                value="${escapeHtml(state.formDate)}"
              />
            </div>
            <div class="field-group">
              <label for="att-status-select" class="field-label">Status</label>
              <select id="att-status-select" class="input">
                <option value="Present" ${state.formStatus === "Present" ? "selected" : ""}>Present</option>
                <option value="Absent" ${state.formStatus === "Absent" ? "selected" : ""}>Absent</option>
              </select>
            </div>
            <div>
              <button type="submit" class="btn btn-primary" style="width:100%;" ${
                state.submitting ? "disabled" : ""
              }>
                ${state.submitting ? "Saving..." : "Save Attendance"}
              </button>
            </div>
          </form>

          ${
            state.feedback
              ? `<div class="alert ${
                  state.feedbackType === "success" ? "alert-success" : "alert-error"
                }" role="alert">${escapeHtml(state.feedback)}</div>`
              : ""
          }
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Attendance Register</h2>
              <p class="card-subtitle">
                Filtered Attendance: <strong>${escapeHtml(
                  state.summary.attendance_percentage
                )}%</strong> (${escapeHtml(state.summary.present_days)} Present / ${escapeHtml(
      state.summary.total_recorded_days
    )} Recorded)
              </p>
            </div>
          </div>

          <form id="attendance-filter-form" class="filter-bar">
            ${renderSearchBar({
              id: "att-search-input",
              value: state.search,
              placeholder: "Filter by roll number or student name...",
              ariaLabel: "Filter attendance records"
            })}
            <select id="att-class-filter" class="select" aria-label="Filter by class">
              ${classOptions}
            </select>
            <select id="att-date-filter" class="select" aria-label="Filter by date">
              ${dateOptions}
            </select>
            <button type="submit" class="btn btn-secondary">Apply</button>
          </form>

          ${
            state.error
              ? `<div class="alert alert-error">${escapeHtml(state.error)}</div>`
              : state.loading
              ? renderLoadingState("Loading attendance register...")
              : renderDataTable({
                  columns,
                  rows: state.records.slice(0, 120),
                  emptyMessage: "No attendance records match your filters."
                })
          }
        </section>
      </div>
    `;

    const entryForm = container.querySelector("#attendance-entry-form");
    entryForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.formRoll = container.querySelector("#att-roll-input")?.value || "";
      state.formDate = container.querySelector("#att-date-input")?.value || "";
      state.formStatus = container.querySelector("#att-status-select")?.value || "Present";
      submitNewAttendance(container);
    });

    const filterForm = container.querySelector("#attendance-filter-form");
    const classFilter = container.querySelector("#att-class-filter");
    const dateFilter = container.querySelector("#att-date-filter");
    const applyFilters = () => {
      state.search = container.querySelector("#att-search-input")?.value.trim() || "";
      state.className = classFilter?.value || "All";
      state.date = dateFilter?.value || "";
      fetchAttendance(container);
    };

    filterForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      applyFilters();
    });
    classFilter?.addEventListener("change", applyFilters);
    dateFilter?.addEventListener("change", applyFilters);
  }

  return {
    mount(container) {
      fetchAttendance(container);
    }
  };
}
