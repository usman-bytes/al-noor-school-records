import { api } from "../services/api.js";
import { escapeHtml } from "../utils/validators.js";

export function createStaffLoginPage({ onLoginSuccess, onOfflineError }) {
  const state = {
    username: "admin",
    password: "",
    loading: false,
    error: ""
  };

  async function submitLogin(container) {
    if (!state.username.trim() || !state.password) {
      state.error = "Please enter both staff username and password.";
      render(container);
      return;
    }

    state.loading = true;
    state.error = "";
    render(container);

    try {
      const res = await api.loginStaff({
        username: state.username.trim(),
        password: state.password
      });
      if (onLoginSuccess) {
        onLoginSuccess(res.user);
      }
    } catch (err) {
      state.error = err.message || "Unable to sign in.";
      if (err.offline && onOfflineError) {
        onOfflineError(err.message);
      }
      state.loading = false;
      render(container);
    }
  }

  function render(container) {
    container.innerHTML = `
      <div class="parent-lookup-shell fade-in" style="max-width: 480px;">
        <section class="hero-banner" style="padding: 20px 22px;">
          <div>
            <div class="hero-eyebrow">Protected Staff Portal</div>
            <h1 class="hero-title">Staff Admin Sign In</h1>
            <p class="hero-subtitle">
              Sign in to manage students, attendance, fee payments, custom fields, and student PDF reports.
            </p>
          </div>
        </section>

        <section class="card">
          <h2 class="card-title">Enter Staff Credentials</h2>
          <p class="card-subtitle">
            Parent Fee-Status lookup remains public without sign-in.
          </p>

          <form id="staff-login-form" style="margin-top: 16px; display: flex; flex-direction: column; gap: 12px;" novalidate>
            <div class="field-group">
              <label for="staff-username" class="field-label">Username</label>
              <input
                id="staff-username"
                type="text"
                class="input"
                value="${escapeHtml(state.username)}"
                autocomplete="username"
              />
            </div>

            <div class="field-group">
              <label for="staff-password" class="field-label">Password</label>
              <input
                id="staff-password"
                type="password"
                class="input"
                value="${escapeHtml(state.password)}"
                placeholder="Enter staff admin password"
                autocomplete="current-password"
              />
            </div>

            <button type="submit" class="btn btn-primary" ${state.loading ? "disabled" : ""}>
              ${state.loading ? "Signing in..." : "Sign In to Staff Portal"}
            </button>
          </form>

          ${
            state.error
              ? `<div class="alert alert-error" role="alert">${escapeHtml(state.error)}</div>`
              : ""
          }

          <div class="alert alert-info" style="margin-top: 14px;">
            <span>Default initial demo credentials: <strong>admin</strong> / <strong>alnoor2026</strong> (you can change the password anytime inside <strong>Settings</strong>).</span>
          </div>
        </section>
      </div>
    `;

    container.querySelector("#staff-login-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      state.username = container.querySelector("#staff-username")?.value || "";
      state.password = container.querySelector("#staff-password")?.value || "";
      submitLogin(container);
    });
  }

  return {
    mount(container) {
      render(container);
    }
  };
}
