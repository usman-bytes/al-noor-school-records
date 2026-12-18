import { renderDataTable } from "../components/DataTable.js";
import { renderLoadingState } from "../components/LoadingState.js";
import { renderSearchBar } from "../components/SearchBar.js";
import { renderStatusBadge } from "../components/StatusBadge.js";
import { api } from "../services/api.js";
import {
  escapeHtml,
  formatCurrency,
  validateRollNumberInput
} from "../utils/validators.js";

const ALL_CLASSES = Array.from({ length: 10 }, (_, idx) => `Class ${idx + 1}`);

export function createStudentsPage({ onOfflineError, onAuthRequired }) {
  const state = {
    loading: true,
    error: "",
    search: "",
    className: "All",
    students: [],
    classes: ALL_CLASSES,
    customFields: [],
    showCreateModal: false,
    savingCreate: false,
    createError: "",
    createSuccess: "",
    form: {
      roll_number: "",
      full_name: "",
      class_name: "Class 1",
      section: "A",
      monthly_fee: "",
      paid_amount: "0",
      custom_fields: {}
    }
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
      state.customFields = data.custom_fields || [];
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.error = err.message || "Unable to load students.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
    } finally {
      state.loading = false;
      render(container);
    }
  }

  async function submitNewStudent(container) {
    const rollCheck = validateRollNumberInput(state.form.roll_number);
    if (!rollCheck.valid) {
      state.createError = rollCheck.error;
      render(container);
      return;
    }

    state.savingCreate = true;
    state.createError = "";
    render(container);

    try {
      const res = await api.createStudent({
        roll_number: rollCheck.value,
        full_name: state.form.full_name,
        class_name: state.form.class_name,
        section: state.form.section,
        monthly_fee: state.form.monthly_fee === "" ? null : state.form.monthly_fee,
        paid_amount: state.form.paid_amount === "" ? 0 : state.form.paid_amount,
        custom_fields: state.form.custom_fields
      });
      state.showCreateModal = false;
      state.createSuccess = `Added student ${res.student.full_name} (${res.student.roll_number}) to SQLite.`;
      state.form = {
        roll_number: "",
        full_name: "",
        class_name: "Class 1",
        section: "A",
        monthly_fee: "",
        paid_amount: "0",
        custom_fields: {}
      };
      await fetchStudents(container);
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.createError = err.message || "Unable to create student.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
      state.savingCreate = false;
      render(container);
    } finally {
      state.savingCreate = false;
    }
  }

  function renderCreateModal() {
    if (!state.showCreateModal) return "";

    const classSelectOptions = ALL_CLASSES.map(
      (cls) =>
        `<option value="${escapeHtml(cls)}" ${
          state.form.class_name === cls ? "selected" : ""
        }>${escapeHtml(cls)}</option>`
    ).join("");

    const customInputsHtml = state.customFields
      .map((cf) => {
        const val = state.form.custom_fields[cf.field_key] || "";
        return `
          <div class="field-group">
            <label for="new-cf-${escapeHtml(cf.field_key)}" class="field-label">
              ${escapeHtml(cf.field_label)}${cf.is_required ? " *" : ""}
            </label>
            <input
              id="new-cf-${escapeHtml(cf.field_key)}"
              type="${escapeHtml(cf.field_type || "text")}"
              class="input"
              data-custom-key="${escapeHtml(cf.field_key)}"
              value="${escapeHtml(val)}"
              ${cf.is_required ? "required" : ""}
            />
          </div>
        `;
      })
      .join("");

    return `
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="add-student-title">
        <div class="modal-card fade-in" style="max-width: 560px; max-height: 90vh; overflow-y: auto;">
          <h2 id="add-student-title" class="card-title">Add New Student</h2>
          <p class="card-subtitle" style="margin-top:4px;">
            Creates a new student record in SQLite with initial fee entry and custom fields.
          </p>

          <form id="create-student-form" style="margin-top:16px;" novalidate>
            <div class="form-grid">
              <div class="field-group">
                <label for="new-roll" class="field-label">Roll Number *</label>
                <input
                  id="new-roll"
                  type="text"
                  class="input"
                  value="${escapeHtml(state.form.roll_number)}"
                  placeholder="e.g., AN-1101"
                />
              </div>

              <div class="field-group">
                <label for="new-name" class="field-label">Full Name *</label>
                <input
                  id="new-name"
                  type="text"
                  class="input"
                  value="${escapeHtml(state.form.full_name)}"
                  placeholder="e.g., Hamza Ali"
                />
              </div>

              <div class="field-group">
                <label for="new-class" class="field-label">Class *</label>
                <select id="new-class" class="input">${classSelectOptions}</select>
              </div>

              <div class="field-group">
                <label for="new-section" class="field-label">Section *</label>
                <select id="new-section" class="input">
                  <option value="A" ${state.form.section === "A" ? "selected" : ""}>A</option>
                  <option value="B" ${state.form.section === "B" ? "selected" : ""}>B</option>
                  <option value="C" ${state.form.section === "C" ? "selected" : ""}>C</option>
                </select>
              </div>

              <div class="field-group">
                <label for="new-fee" class="field-label">Monthly Fee (PKR, optional)</label>
                <input
                  id="new-fee"
                  type="number"
                  min="0"
                  step="1"
                  class="input"
                  value="${escapeHtml(state.form.monthly_fee)}"
                  placeholder="Auto by class if blank"
                />
              </div>

              <div class="field-group">
                <label for="new-paid" class="field-label">Initial Paid Amount (PKR)</label>
                <input
                  id="new-paid"
                  type="number"
                  min="0"
                  step="1"
                  class="input"
                  value="${escapeHtml(state.form.paid_amount)}"
                />
              </div>

              ${customInputsHtml}
            </div>

            ${
              state.createError
                ? `<div class="alert alert-error" role="alert">${escapeHtml(state.createError)}</div>`
                : ""
            }

            <div class="modal-actions">
              <button type="button" id="cancel-add-student" class="btn btn-secondary">Cancel</button>
              <button type="submit" class="btn btn-primary" ${state.savingCreate ? "disabled" : ""}>
                ${state.savingCreate ? "Saving..." : "Save Student"}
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

    const columns = [
      {
        key: "roll_number",
        label: "Roll No.",
        render: (r) => `<span class="roll-pill">${escapeHtml(r.roll_number)}</span>`
      },
      {
        key: "full_name",
        label: "Student Name",
        render: (r) => {
          const extras = (r.custom_fields || [])
            .filter((cf) => cf.field_value)
            .map((cf) => `${cf.field_label}: ${cf.field_value}`)
            .join(" • ");
          return `
            <div>
              <strong>${escapeHtml(r.full_name)}</strong>
              ${
                extras
                  ? `<div style="font-size:0.78rem;color:var(--color-text-subtle);margin-top:2px;">${escapeHtml(
                      extras
                    )}</div>`
                  : ""
              }
            </div>
          `;
        }
      },
      { key: "class_name", label: "Class" },
      { key: "section", label: "Sec" },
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
        label: "Outstanding",
        numeric: true,
        render: (r) =>
          r.outstanding_fees === 0
            ? renderStatusBadge("Paid")
            : `<strong style="color:var(--color-danger-text);">${escapeHtml(
                formatCurrency(r.outstanding_fees)
              )}</strong>`
      },
      {
        key: "report",
        label: "Performance PDF",
        render: (r) =>
          `<a class="btn btn-secondary btn-sm" href="${escapeHtml(
            api.getStudentReportPdfUrl(r.roll_number)
          )}" target="_blank" rel="noopener">Download PDF</a>`
      }
    ];

    container.innerHTML = `
      <div class="fade-in">
        <section class="card">
          <div class="card-header">
            <div>
              <h1 class="card-title">Student Directory</h1>
              <p class="card-subtitle">
                Showing ${escapeHtml(state.students.length)} student records from SQLite.
              </p>
            </div>
            <button type="button" id="open-add-student-btn" class="btn btn-primary">
              + Add Student
            </button>
          </div>

          ${
            state.createSuccess
              ? `<div class="alert alert-success" style="margin-bottom:14px;" role="status">${escapeHtml(
                  state.createSuccess
                )}</div>`
              : ""
          }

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
      ${renderCreateModal()}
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

    container.querySelector("#open-add-student-btn")?.addEventListener("click", () => {
      state.showCreateModal = true;
      state.createError = "";
      state.createSuccess = "";
      render(container);
    });

    container.querySelector("#cancel-add-student")?.addEventListener("click", () => {
      state.showCreateModal = false;
      state.createError = "";
      render(container);
    });

    container.querySelector("#create-student-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.form.roll_number = container.querySelector("#new-roll")?.value || "";
      state.form.full_name = container.querySelector("#new-name")?.value || "";
      state.form.class_name = container.querySelector("#new-class")?.value || "Class 1";
      state.form.section = container.querySelector("#new-section")?.value || "A";
      state.form.monthly_fee = container.querySelector("#new-fee")?.value || "";
      state.form.paid_amount = container.querySelector("#new-paid")?.value || "0";

      const customValues = {};
      container.querySelectorAll("[data-custom-key]").forEach((inputEl) => {
        const key = inputEl.getAttribute("data-custom-key");
        if (key) customValues[key] = inputEl.value;
      });
      state.form.custom_fields = customValues;
      submitNewStudent(container);
    });
  }

  return {
    mount(container) {
      fetchStudents(container);
    }
  };
}
