import { renderDataTable } from "../components/DataTable.js";
import { renderLoadingState } from "../components/LoadingState.js";
import { renderStatusBadge } from "../components/StatusBadge.js";
import { api } from "../services/api.js";
import {
  escapeHtml,
  formatCurrency,
  validateRollNumberInput
} from "../utils/validators.js";

export function createSettingsPage({ onOfflineError, onAuthRequired }) {
  const state = {
    loading: true,
    studentsList: [],
    selectedRoll: "AN-101",
    rollSearchInput: "AN-101",
    loadingStudent: false,
    studentProfile: null,
    crudTab: "fees", // 'fees' | 'attendance'
    crudError: "",
    crudSuccess: "",

    // Fee create / edit state
    newFeeMonth: "December 2026",
    newFeeAmount: "2500",
    newFeePaid: "0",
    newFeeDueDate: "2026-12-10",
    editingFee: null,

    // Attendance create / edit state
    newAttDate: "2026-11-18",
    newAttStatus: "Present",
    editingAtt: null,

    // Custom fields state
    fields: [],
    fieldError: "",
    fieldSuccess: "",
    newLabel: "",
    newType: "text",
    newRequired: false,
    savingField: false,

    // Password state
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    pwError: "",
    pwSuccess: "",
    savingPw: false
  };

  function handleError(err, setter) {
    if (err.authRequired && onAuthRequired) {
      onAuthRequired();
      return true;
    }
    if (err.offline && onOfflineError) {
      onOfflineError(err.message);
    }
    setter(err.message || "Operation failed.");
    return false;
  }

  async function loadInitial(container) {
    state.loading = true;
    render(container);
    try {
      const [fieldsRes, studentsRes] = await Promise.all([
        api.getCustomFields(),
        api.getStudents()
      ]);
      state.fields = fieldsRes.fields || [];
      state.studentsList = studentsRes.students || [];
      if (state.studentsList.length > 0 && !state.selectedRoll) {
        state.selectedRoll = state.studentsList[0].roll_number;
        state.rollSearchInput = state.selectedRoll;
      }
      if (state.selectedRoll) {
        await fetchStudentRecords(state.selectedRoll, container, false);
      }
    } catch (err) {
      if (handleError(err, (m) => { state.crudError = m; })) return;
    } finally {
      state.loading = false;
      render(container);
    }
  }

  async function fetchStudentRecords(roll, container, shouldRender = true) {
    const check = validateRollNumberInput(roll);
    if (!check.valid) {
      state.crudError = check.error;
      state.crudSuccess = "";
      if (shouldRender) render(container);
      return;
    }
    state.loadingStudent = true;
    state.crudError = "";
    if (shouldRender) render(container);

    try {
      const profile = await api.getStudentByRoll(check.value);
      state.studentProfile = profile;
      state.selectedRoll = profile.student.roll_number;
      state.rollSearchInput = profile.student.roll_number;
      state.editingFee = null;
      state.editingAtt = null;
    } catch (err) {
      if (handleError(err, (m) => { state.crudError = m; })) return;
      state.studentProfile = null;
    } finally {
      state.loadingStudent = false;
      if (shouldRender) render(container);
    }
  }

  async function addFee(container) {
    if (!state.studentProfile) return;
    state.crudError = "";
    state.crudSuccess = "";
    try {
      const res = await api.createFee({
        roll_number: state.studentProfile.student.roll_number,
        fee_month: state.newFeeMonth,
        fee_amount: state.newFeeAmount,
        paid_amount: state.newFeePaid,
        due_date: state.newFeeDueDate || null
      });
      state.crudSuccess = `Added ${res.record.fee_month} fee (${res.record.payment_status}) for ${res.record.roll_number}. Synced to Admin & Parent views.`;
      await fetchStudentRecords(state.studentProfile.student.roll_number, container);
    } catch (err) {
      if (handleError(err, (m) => { state.crudError = m; })) return;
      render(container);
    }
  }

  async function saveFeeEdit(container) {
    if (!state.editingFee) return;
    state.crudError = "";
    state.crudSuccess = "";
    try {
      const res = await api.updateFeeFull(state.editingFee.id, {
        fee_month: state.editingFee.fee_month,
        fee_amount: state.editingFee.fee_amount,
        paid_amount: state.editingFee.paid_amount,
        due_date: state.editingFee.due_date || null
      });
      state.editingFee = null;
      state.crudSuccess = `Updated ${res.record.fee_month} fee (${res.record.payment_status}). Synced to Admin & Parent views.`;
      await fetchStudentRecords(state.studentProfile.student.roll_number, container);
    } catch (err) {
      if (handleError(err, (m) => { state.crudError = m; })) return;
      render(container);
    }
  }

  async function removeFee(feeId, container) {
    state.crudError = "";
    state.crudSuccess = "";
    try {
      await api.deleteFee(feeId);
      state.crudSuccess = "Fee record deleted from SQLite. Synced to Admin & Parent views.";
      await fetchStudentRecords(state.studentProfile.student.roll_number, container);
    } catch (err) {
      if (handleError(err, (m) => { state.crudError = m; })) return;
      render(container);
    }
  }

  async function addAttendance(container) {
    if (!state.studentProfile) return;
    state.crudError = "";
    state.crudSuccess = "";
    try {
      const res = await api.recordAttendance({
        roll_number: state.studentProfile.student.roll_number,
        attendance_date: state.newAttDate,
        status: state.newAttStatus
      });
      state.crudSuccess = `Added attendance (${res.record.status} on ${res.record.attendance_date}). Synced to Admin & Parent views.`;
      await fetchStudentRecords(state.studentProfile.student.roll_number, container);
    } catch (err) {
      if (handleError(err, (m) => { state.crudError = m; })) return;
      render(container);
    }
  }

  async function saveAttendanceEdit(container) {
    if (!state.editingAtt) return;
    state.crudError = "";
    state.crudSuccess = "";
    try {
      const res = await api.updateAttendance(state.editingAtt.id, {
        attendance_date: state.editingAtt.attendance_date,
        status: state.editingAtt.status
      });
      state.editingAtt = null;
      state.crudSuccess = `Updated attendance (${res.record.status} on ${res.record.attendance_date}). Synced to Admin & Parent views.`;
      await fetchStudentRecords(state.studentProfile.student.roll_number, container);
    } catch (err) {
      if (handleError(err, (m) => { state.crudError = m; })) return;
      render(container);
    }
  }

  async function removeAttendance(attId, container) {
    state.crudError = "";
    state.crudSuccess = "";
    try {
      await api.deleteAttendance(attId);
      state.crudSuccess = "Attendance record deleted from SQLite. Synced to Admin & Parent views.";
      await fetchStudentRecords(state.studentProfile.student.roll_number, container);
    } catch (err) {
      if (handleError(err, (m) => { state.crudError = m; })) return;
      render(container);
    }
  }

  async function addField(container) {
    if (!state.newLabel.trim()) {
      state.fieldError = "Please enter a field label (e.g., Guardian Name).";
      state.fieldSuccess = "";
      render(container);
      return;
    }

    state.savingField = true;
    state.fieldError = "";
    state.fieldSuccess = "";
    render(container);

    try {
      const res = await api.createCustomField({
        field_label: state.newLabel.trim(),
        field_type: state.newType,
        is_required: state.newRequired
      });
      state.fieldSuccess = `Added custom field "${res.field.field_label}" to student creation flow.`;
      state.newLabel = "";
      state.newType = "text";
      state.newRequired = false;
      const fieldsRes = await api.getCustomFields();
      state.fields = fieldsRes.fields || [];
    } catch (err) {
      if (handleError(err, (m) => { state.fieldError = m; })) return;
    } finally {
      state.savingField = false;
      render(container);
    }
  }

  async function deleteField(fieldId, container) {
    state.fieldError = "";
    state.fieldSuccess = "";
    try {
      await api.deleteCustomField(fieldId);
      state.fieldSuccess = "Custom field removed.";
      const fieldsRes = await api.getCustomFields();
      state.fields = fieldsRes.fields || [];
      render(container);
    } catch (err) {
      if (handleError(err, (m) => { state.fieldError = m; })) return;
      render(container);
    }
  }

  async function submitPasswordChange(container) {
    state.savingPw = true;
    state.pwError = "";
    state.pwSuccess = "";
    render(container);

    try {
      const res = await api.changeStaffPassword({
        current_password: state.currentPassword,
        new_password: state.newPassword,
        confirm_password: state.confirmPassword
      });
      state.pwSuccess = res.message || "Staff admin password updated successfully.";
      state.currentPassword = "";
      state.newPassword = "";
      state.confirmPassword = "";
    } catch (err) {
      if (handleError(err, (m) => { state.pwError = m; })) return;
    } finally {
      state.savingPw = false;
      render(container);
    }
  }

  function renderCrudBody() {
    if (state.loadingStudent) {
      return renderLoadingState("Loading student fee & attendance records...");
    }
    if (!state.studentProfile) {
      return `<div class="empty-state">Select a student or enter a Roll Number above to manage Fee &amp; Attendance status.</div>`;
    }

    const { student, fees, fee_summary, attendance_records, attendance_summary } = state.studentProfile;

    const feeColumns = [
      { key: "fee_month", label: "Month" },
      { key: "due_date", label: "Due Date", render: (r) => escapeHtml(r.due_date || "-") },
      { key: "fee_amount", label: "Assigned", numeric: true, render: (r) => formatCurrency(r.fee_amount) },
      { key: "paid_amount", label: "Paid", numeric: true, render: (r) => formatCurrency(r.paid_amount) },
      { key: "payment_status", label: "Status", render: (r) => renderStatusBadge(r.payment_status) },
      {
        key: "actions",
        label: "Actions",
        render: (r) => `
          <div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-fee="${escapeHtml(r.id)}">Edit</button>
            <button type="button" class="btn btn-secondary btn-sm" style="color:var(--color-danger-text);" data-del-fee="${escapeHtml(r.id)}">Delete</button>
          </div>
        `
      }
    ];

    const attColumns = [
      { key: "attendance_date", label: "Date", numeric: true },
      { key: "status", label: "Status", render: (r) => renderStatusBadge(r.status) },
      {
        key: "actions",
        label: "Actions",
        render: (r) => `
          <div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" data-edit-att="${escapeHtml(r.id)}">Edit</button>
            <button type="button" class="btn btn-secondary btn-sm" style="color:var(--color-danger-text);" data-del-att="${escapeHtml(r.id)}">Delete</button>
          </div>
        `
      }
    ];

    return `
      <div class="student-profile-header" style="margin-top: 14px;">
        <div>
          <span class="roll-pill">${escapeHtml(student.roll_number)}</span>
          <strong style="margin-left:8px;">${escapeHtml(student.full_name)}</strong>
          <span style="color:var(--color-text-subtle);margin-left:6px;">
            (${escapeHtml(student.class_name)} • Sec ${escapeHtml(student.section)})
          </span>
        </div>
        <div style="font-size:0.85rem;color:var(--color-text-muted);">
          Unpaid: <strong>${escapeHtml(formatCurrency(fee_summary.total_unpaid))}</strong> &bull;
          Attendance: <strong>${escapeHtml(attendance_summary.attendance_percentage)}%</strong>
          (${escapeHtml(attendance_summary.present_days)}/${escapeHtml(attendance_summary.total_recorded_days)})
        </div>
      </div>

      <div class="filter-bar" style="margin-bottom: 14px;">
        <button
          type="button"
          class="btn ${state.crudTab === "fees" ? "btn-primary" : "btn-secondary"} btn-sm"
          data-crud-tab="fees"
        >
          Fee Status CRUD (${escapeHtml(fees.length)})
        </button>
        <button
          type="button"
          class="btn ${state.crudTab === "attendance" ? "btn-primary" : "btn-secondary"} btn-sm"
          data-crud-tab="attendance"
        >
          Attendance Status CRUD (${escapeHtml(attendance_records.length)})
        </button>
      </div>

      ${
        state.crudTab === "fees"
          ? `
            <form id="crud-add-fee-form" class="form-grid" style="margin-bottom:16px;" novalidate>
              <div class="field-group">
                <label for="crud-fee-month" class="field-label">Fee Month</label>
                <input id="crud-fee-month" type="text" class="input" value="${escapeHtml(state.newFeeMonth)}" placeholder="e.g., December 2026" />
              </div>
              <div class="field-group">
                <label for="crud-fee-amount" class="field-label">Assigned Fee (PKR)</label>
                <input id="crud-fee-amount" type="number" min="0" step="1" class="input" value="${escapeHtml(state.newFeeAmount)}" />
              </div>
              <div class="field-group">
                <label for="crud-fee-paid" class="field-label">Paid Amount (PKR)</label>
                <input id="crud-fee-paid" type="number" min="0" step="1" class="input" value="${escapeHtml(state.newFeePaid)}" />
              </div>
              <div class="field-group">
                <label for="crud-fee-due" class="field-label">Due Date</label>
                <input id="crud-fee-due" type="date" class="input" value="${escapeHtml(state.newFeeDueDate)}" />
              </div>
              <div>
                <button type="submit" class="btn btn-primary" style="width:100%;">+ Add Fee</button>
              </div>
            </form>
            ${renderDataTable({
              columns: feeColumns,
              rows: fees,
              emptyMessage: "No fee records for this student."
            })}
          `
          : `
            <form id="crud-add-att-form" class="form-grid" style="margin-bottom:16px;" novalidate>
              <div class="field-group">
                <label for="crud-att-date" class="field-label">Attendance Date</label>
                <input id="crud-att-date" type="date" class="input" value="${escapeHtml(state.newAttDate)}" />
              </div>
              <div class="field-group">
                <label for="crud-att-status" class="field-label">Status</label>
                <select id="crud-att-status" class="input">
                  <option value="Present" ${state.newAttStatus === "Present" ? "selected" : ""}>Present</option>
                  <option value="Absent" ${state.newAttStatus === "Absent" ? "selected" : ""}>Absent</option>
                </select>
              </div>
              <div>
                <button type="submit" class="btn btn-primary" style="width:100%;">+ Add Attendance</button>
              </div>
            </form>
            ${renderDataTable({
              columns: attColumns,
              rows: attendance_records,
              emptyMessage: "No attendance records for this student."
            })}
          `
      }
    `;
  }

  function renderEditModals() {
    if (state.editingFee) {
      const f = state.editingFee;
      return `
        <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="crud-edit-fee-title">
          <div class="modal-card fade-in">
            <h2 id="crud-edit-fee-title" class="card-title">Edit Fee Record</h2>
            <p class="card-subtitle" style="margin-top:4px;">Status updates automatically and syncs across Admin &amp; Parent views.</p>
            <form id="crud-edit-fee-form" style="margin-top:14px;display:flex;flex-direction:column;gap:10px;" novalidate>
              <div class="field-group">
                <label for="edit-fee-month" class="field-label">Fee Month</label>
                <input id="edit-fee-month" type="text" class="input" value="${escapeHtml(f.fee_month)}" />
              </div>
              <div class="field-group">
                <label for="edit-fee-amount" class="field-label">Assigned Fee (PKR)</label>
                <input id="edit-fee-amount" type="number" min="0" step="1" class="input" value="${escapeHtml(f.fee_amount)}" />
              </div>
              <div class="field-group">
                <label for="edit-fee-paid" class="field-label">Paid Amount (PKR)</label>
                <input id="edit-fee-paid" type="number" min="0" step="1" class="input" value="${escapeHtml(f.paid_amount)}" />
              </div>
              <div class="field-group">
                <label for="edit-fee-due" class="field-label">Due Date</label>
                <input id="edit-fee-due" type="date" class="input" value="${escapeHtml(f.due_date || "")}" />
              </div>
              <div class="modal-actions">
                <button type="button" id="cancel-crud-fee" class="btn btn-secondary">Cancel</button>
                <button type="submit" class="btn btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (state.editingAtt) {
      const a = state.editingAtt;
      return `
        <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="crud-edit-att-title">
          <div class="modal-card fade-in">
            <h2 id="crud-edit-att-title" class="card-title">Edit Attendance Record</h2>
            <p class="card-subtitle" style="margin-top:4px;">Changes update class &amp; student percentages across Admin &amp; Parent views.</p>
            <form id="crud-edit-att-form" style="margin-top:14px;display:flex;flex-direction:column;gap:10px;" novalidate>
              <div class="field-group">
                <label for="edit-att-date" class="field-label">Attendance Date</label>
                <input id="edit-att-date" type="date" class="input" value="${escapeHtml(a.attendance_date)}" />
              </div>
              <div class="field-group">
                <label for="edit-att-status" class="field-label">Status</label>
                <select id="edit-att-status" class="input">
                  <option value="Present" ${a.status === "Present" ? "selected" : ""}>Present</option>
                  <option value="Absent" ${a.status === "Absent" ? "selected" : ""}>Absent</option>
                </select>
              </div>
              <div class="modal-actions">
                <button type="button" id="cancel-crud-att" class="btn btn-secondary">Cancel</button>
                <button type="submit" class="btn btn-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    return "";
  }

  function render(container) {
    const studentSelectOptions = state.studentsList
      .map(
        (s) =>
          `<option value="${escapeHtml(s.roll_number)}" ${
            state.selectedRoll === s.roll_number ? "selected" : ""
          }>${escapeHtml(s.roll_number)} — ${escapeHtml(s.full_name)} (${escapeHtml(
            s.class_name
          )})</option>`
      )
      .join("");

    const cfColumns = [
      { key: "field_label", label: "Field Label" },
      {
        key: "field_key",
        label: "Storage Key",
        render: (r) => `<span class="roll-pill">${escapeHtml(r.field_key)}</span>`
      },
      { key: "field_type", label: "Input Type" },
      {
        key: "is_required",
        label: "Required",
        render: (r) => (r.is_required ? "Yes" : "Optional")
      },
      {
        key: "actions",
        label: "Action",
        render: (r) =>
          `<button type="button" class="btn btn-secondary btn-sm" data-delete-field="${escapeHtml(
            r.id
          )}">Remove</button>`
      }
    ];

    container.innerHTML = `
      <div class="fade-in">
        <section class="hero-banner">
          <div>
            <div class="hero-eyebrow">Staff Administration Settings</div>
            <h1 class="hero-title">Admin Record CRUD, Custom Fields &amp; Security</h1>
            <p class="hero-subtitle">
              Add, update, or delete student Fee &amp; Attendance statuses (synced to both Admin &amp; Parent views), configure custom fields, and manage your password.
            </p>
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Student Status Management (Fee &amp; Attendance CRUD)</h2>
              <p class="card-subtitle">
                Changes made here update SQLite immediately and reflect live in both Staff Admin and Parent Portal views.
              </p>
            </div>
          </div>

          <form id="crud-student-select-form" class="filter-bar" novalidate>
            <select id="crud-student-dropdown" class="select" style="flex:1 1 260px;" aria-label="Select Student">
              ${studentSelectOptions}
            </select>
            <input
              id="crud-roll-input"
              type="text"
              class="input"
              style="flex:0 1 180px;"
              value="${escapeHtml(state.rollSearchInput)}"
              placeholder="Roll No. (e.g., AN-101)"
              aria-label="Roll number lookup"
            />
            <button type="submit" class="btn btn-primary">Load Student</button>
          </form>

          ${
            state.crudError
              ? `<div class="alert alert-error" role="alert">${escapeHtml(state.crudError)}</div>`
              : ""
          }
          ${
            state.crudSuccess
              ? `<div class="alert alert-success" role="status">${escapeHtml(state.crudSuccess)}</div>`
              : ""
          }

          ${state.loading ? renderLoadingState("Loading students...") : renderCrudBody()}
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Custom Fields for Student Project Flow</h2>
              <p class="card-subtitle">
                Any field added here appears automatically in the Create Student form and student PDF reports.
              </p>
            </div>
          </div>

          <form id="custom-field-form" class="form-grid" novalidate>
            <div class="field-group">
              <label for="cf-label" class="field-label">Field Label</label>
              <input
                id="cf-label"
                type="text"
                class="input"
                value="${escapeHtml(state.newLabel)}"
                placeholder="e.g., Guardian Name, Blood Group"
              />
            </div>

            <div class="field-group">
              <label for="cf-type" class="field-label">Input Type</label>
              <select id="cf-type" class="input">
                <option value="text" ${state.newType === "text" ? "selected" : ""}>Text</option>
                <option value="tel" ${state.newType === "tel" ? "selected" : ""}>Phone / Tel</option>
                <option value="number" ${state.newType === "number" ? "selected" : ""}>Number</option>
                <option value="date" ${state.newType === "date" ? "selected" : ""}>Date</option>
              </select>
            </div>

            <div class="field-group" style="justify-content: center;">
              <label class="field-label" style="display:flex;align-items:center;gap:8px;cursor:pointer;min-height:40px;">
                <input id="cf-required" type="checkbox" ${state.newRequired ? "checked" : ""} />
                <span>Required field</span>
              </label>
            </div>

            <div>
              <button type="submit" class="btn btn-primary" style="width:100%;" ${
                state.savingField ? "disabled" : ""
              }>
                ${state.savingField ? "Adding..." : "Add Custom Field"}
              </button>
            </div>
          </form>

          ${
            state.fieldError
              ? `<div class="alert alert-error" role="alert">${escapeHtml(state.fieldError)}</div>`
              : ""
          }
          ${
            state.fieldSuccess
              ? `<div class="alert alert-success" role="status">${escapeHtml(state.fieldSuccess)}</div>`
              : ""
          }

          <div style="margin-top: 16px;">
            ${
              state.loading
                ? renderLoadingState("Loading custom fields...")
                : renderDataTable({
                    columns: cfColumns,
                    rows: state.fields,
                    emptyMessage: "No custom fields defined yet."
                  })
            }
          </div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Change Staff Admin Password</h2>
              <p class="card-subtitle">
                Updates the hashed administrator password stored in the SQLite StaffUsers table.
              </p>
            </div>
          </div>

          <form id="change-password-form" class="form-grid" novalidate>
            <div class="field-group">
              <label for="pw-current" class="field-label">Current Password</label>
              <input
                id="pw-current"
                type="password"
                class="input"
                value="${escapeHtml(state.currentPassword)}"
                autocomplete="current-password"
              />
            </div>

            <div class="field-group">
              <label for="pw-new" class="field-label">New Password (min 6 chars)</label>
              <input
                id="pw-new"
                type="password"
                class="input"
                value="${escapeHtml(state.newPassword)}"
                autocomplete="new-password"
              />
            </div>

            <div class="field-group">
              <label for="pw-confirm" class="field-label">Confirm New Password</label>
              <input
                id="pw-confirm"
                type="password"
                class="input"
                value="${escapeHtml(state.confirmPassword)}"
                autocomplete="new-password"
              />
            </div>

            <div>
              <button type="submit" class="btn btn-primary" style="width:100%;" ${
                state.savingPw ? "disabled" : ""
              }>
                ${state.savingPw ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>

          ${
            state.pwError
              ? `<div class="alert alert-error" role="alert">${escapeHtml(state.pwError)}</div>`
              : ""
          }
          ${
            state.pwSuccess
              ? `<div class="alert alert-success" role="status">${escapeHtml(state.pwSuccess)}</div>`
              : ""
          }
        </section>
      </div>
      ${renderEditModals()}
    `;

    // Student selector & Roll search
    const dropdown = container.querySelector("#crud-student-dropdown");
    dropdown?.addEventListener("change", () => {
      state.rollSearchInput = dropdown.value;
      fetchStudentRecords(dropdown.value, container);
    });

    container.querySelector("#crud-student-select-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.rollSearchInput = container.querySelector("#crud-roll-input")?.value || "";
      fetchStudentRecords(state.rollSearchInput, container);
    });

    container.querySelectorAll("[data-crud-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.crudTab = btn.getAttribute("data-crud-tab") || "fees";
        render(container);
      });
    });

    // Fee CRUD handlers
    container.querySelector("#crud-add-fee-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.newFeeMonth = container.querySelector("#crud-fee-month")?.value || "";
      state.newFeeAmount = container.querySelector("#crud-fee-amount")?.value || "";
      state.newFeePaid = container.querySelector("#crud-fee-paid")?.value || "0";
      state.newFeeDueDate = container.querySelector("#crud-fee-due")?.value || "";
      addFee(container);
    });

    container.querySelectorAll("[data-edit-fee]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const feeId = Number(btn.getAttribute("data-edit-fee"));
        const match = state.studentProfile?.fees?.find((f) => f.id === feeId);
        if (match) {
          state.editingFee = { ...match };
          render(container);
        }
      });
    });

    container.querySelectorAll("[data-del-fee]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const feeId = Number(btn.getAttribute("data-del-fee"));
        if (feeId) removeFee(feeId, container);
      });
    });

    container.querySelector("#cancel-crud-fee")?.addEventListener("click", () => {
      state.editingFee = null;
      render(container);
    });

    container.querySelector("#crud-edit-fee-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!state.editingFee) return;
      state.editingFee.fee_month = container.querySelector("#edit-fee-month")?.value || "";
      state.editingFee.fee_amount = container.querySelector("#edit-fee-amount")?.value || "";
      state.editingFee.paid_amount = container.querySelector("#edit-fee-paid")?.value || "0";
      state.editingFee.due_date = container.querySelector("#edit-fee-due")?.value || "";
      saveFeeEdit(container);
    });

    // Attendance CRUD handlers
    container.querySelector("#crud-add-att-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.newAttDate = container.querySelector("#crud-att-date")?.value || "";
      state.newAttStatus = container.querySelector("#crud-att-status")?.value || "Present";
      addAttendance(container);
    });

    container.querySelectorAll("[data-edit-att]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const attId = Number(btn.getAttribute("data-edit-att"));
        const match = state.studentProfile?.attendance_records?.find((a) => a.id === attId);
        if (match) {
          state.editingAtt = { ...match };
          render(container);
        }
      });
    });

    container.querySelectorAll("[data-del-att]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const attId = Number(btn.getAttribute("data-del-att"));
        if (attId) removeAttendance(attId, container);
      });
    });

    container.querySelector("#cancel-crud-att")?.addEventListener("click", () => {
      state.editingAtt = null;
      render(container);
    });

    container.querySelector("#crud-edit-att-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!state.editingAtt) return;
      state.editingAtt.attendance_date = container.querySelector("#edit-att-date")?.value || "";
      state.editingAtt.status = container.querySelector("#edit-att-status")?.value || "Present";
      saveAttendanceEdit(container);
    });

    // Custom fields handlers
    container.querySelector("#custom-field-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.newLabel = container.querySelector("#cf-label")?.value || "";
      state.newType = container.querySelector("#cf-type")?.value || "text";
      state.newRequired = Boolean(container.querySelector("#cf-required")?.checked);
      addField(container);
    });

    container.querySelectorAll("[data-delete-field]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-delete-field"));
        if (id) deleteField(id, container);
      });
    });

    // Password change handler
    container.querySelector("#change-password-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.currentPassword = container.querySelector("#pw-current")?.value || "";
      state.newPassword = container.querySelector("#pw-new")?.value || "";
      state.confirmPassword = container.querySelector("#pw-confirm")?.value || "";
      submitPasswordChange(container);
    });
  }

  return {
    mount(container) {
      loadInitial(container);
    }
  };
}
