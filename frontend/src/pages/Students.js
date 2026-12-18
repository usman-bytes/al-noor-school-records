import { renderDataTable } from "../components/DataTable.js";
import { renderLoadingState } from "../components/LoadingState.js";
import { renderSearchBar } from "../components/SearchBar.js";
import { renderStatusBadge } from "../components/StatusBadge.js";
import { api } from "../services/api.js";
import { escapeHtml, formatCurrency } from "../utils/validators.js";

export function createStudentsPage({ onOfflineError }) {
  const state = {
    loading: true,
    error: "",
    search: "",
    className: "All",
    students: [],
    classes: []
  };

  async function fetchStudents(container) {
    state.loading = true;
    state.error = "";
    render(container);

    try {
      const data = await api.getStudents({
        search: state.search,
        className: state.className
      });
      state.students = data.students || [];
      if (data.classes && data.classes.length) {
        state.classes = data.classes;
      }
    } catch (err) {
      state.error = err.message || "Unable to load students.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
    } finally {
      state.loading = false;
      render(container);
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

    const columns = [
      {
        key: "roll_number",
        label: "Roll No.",
        render: (r) => `<span class="roll-pill">${escapeHtml(r.roll_number)}</span>`
      },
      { key: "full_name", label: "Student Name" },
      { key: "class_name", label: "Class" },
      { key: "section", label: "Section" },
      {
        key: "attendance_percentage",
        label: "Attendance",
        numeric: true,
        render: (r) =>
          `<strong>${escapeHtml(r.attendance_percentage)}%</strong> <span style="color:var(--color-text-subtle);font-size:0.8rem;">(${escapeHtml(
            r.present_days
          )}/${escapeHtml(r.total_recorded_days)})</span>`
      },
      {
        key: "outstanding_fees",
        label: "Outstanding Fee",
        numeric: true,
        render: (r) =>
          r.outstanding_fees === 0
            ? renderStatusBadge("Paid")
            : `<strong style="color:var(--color-danger-text);">${escapeHtml(
                formatCurrency(r.outstanding_fees)
              )}</strong>`
      }
    ];

    container.innerHTML = `
      <div class="fade-in">
        <section class="card">
          <div class="card-header">
            <div>
              <h1 class="card-title">Student Directory</h1>
              <p class="card-subtitle">
                Showing ${escapeHtml(state.students.length)} dummy student records from SQLite.
              </p>
            </div>
          </div>

          <form id="student-filter-form" class="filter-bar">
            ${renderSearchBar({
              id: "student-search-input",
              value: state.search,
              placeholder: "Search by Roll No. (AN-101) or student name...",
              ariaLabel: "Search students"
            })}
            <label for="student-class-select" class="sr-only">Filter by Class</label>
            <select id="student-class-select" class="select">
              ${classOptions}
            </select>
            <button type="submit" class="btn btn-primary">Search</button>
          </form>

          ${
            state.error
              ? `<div class="alert alert-error">${escapeHtml(state.error)}</div>`
              : state.loading
              ? renderLoadingState("Loading student directory...")
              : renderDataTable({
                  columns,
                  rows: state.students,
                  emptyMessage: "No students match your search filter."
                })
          }
        </section>
      </div>
    `;

    const form = container.querySelector("#student-filter-form");
    const searchInput = container.querySelector("#student-search-input");
    const classSelect = container.querySelector("#student-class-select");

    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.search = searchInput?.value.trim() || "";
      state.className = classSelect?.value || "All";
      fetchStudents(container);
    });

    classSelect?.addEventListener("change", () => {
      state.search = searchInput?.value.trim() || "";
      state.className = classSelect.value;
      fetchStudents(container);
    });
  }

  return {
    mount(container) {
      fetchStudents(container);
    }
  };
}
