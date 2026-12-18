import { renderDataTable } from "../components/DataTable.js";
import { renderLoadingState } from "../components/LoadingState.js";
import { api } from "../services/api.js";
import { escapeHtml } from "../utils/validators.js";

export function createSettingsPage({ onOfflineError, onAuthRequired }) {
  const state = {
    loading: true,
    fields: [],
    fieldError: "",
    fieldSuccess: "",
    newLabel: "",
    newType: "text",
    newRequired: false,
    savingField: false,
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    pwError: "",
    pwSuccess: "",
    savingPw: false
  };

  async function loadFields(container) {
    state.loading = true;
    render(container);
    try {
      const data = await api.getCustomFields();
      state.fields = data.fields || [];
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.fieldError = err.message || "Unable to load custom fields.";
      if (err.offline && onOfflineError) onOfflineError(err.message);
    } finally {
      state.loading = false;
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
      await loadFields(container);
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.fieldError = err.message || "Could not add custom field.";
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
      await loadFields(container);
    } catch (err) {
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.fieldError = err.message || "Could not delete custom field.";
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
      if (err.authRequired && onAuthRequired) {
        onAuthRequired();
        return;
      }
      state.pwError = err.message || "Unable to update password.";
    } finally {
      state.savingPw = false;
      render(container);
    }
  }

  function render(container) {
    const columns = [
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
            <h1 class="hero-title">Custom Student Fields &amp; Admin Security</h1>
            <p class="hero-subtitle">
              Configure custom fields for student registration and update your staff administrator password in SQLite.
            </p>
          </div>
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
                    columns,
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
    `;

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
      loadFields(container);
    }
  };
}
