import { renderBottomNavigation } from "./components/BottomNavigation.js";
import { renderNavbar } from "./components/Navbar.js";
import { createAttendancePage } from "./pages/Attendance.js";
import { createDashboardPage } from "./pages/Dashboard.js";
import { createFeesPage } from "./pages/Fees.js";
import { createParentPortalPage } from "./pages/ParentPortal.js";
import { createStudentsPage } from "./pages/Students.js";
import { escapeHtml } from "./utils/validators.js";

export function createApp(rootElement) {
  const state = {
    role: "parent", // 'parent' | 'staff'
    activePage: "parent",
    offlineMessage: ""
  };

  function handleOfflineError(message) {
    state.offlineMessage =
      message ||
      "Database server is currently unavailable. Live records cannot be loaded or saved offline.";
    renderShell();
  }

  function setRole(nextRole) {
    if (nextRole !== "parent" && nextRole !== "staff") return;
    state.role = nextRole;
    state.activePage = nextRole === "staff" ? "dashboard" : "parent";
    state.offlineMessage = "";
    render();
  }

  function navigate(pageId) {
    if (state.role === "parent") {
      state.activePage = "parent";
    } else {
      state.activePage = pageId;
    }
    state.offlineMessage = "";
    render();
  }

  function renderShell() {
    const offlineHtml = state.offlineMessage
      ? `
        <div class="offline-banner" role="alert">
          <span>${escapeHtml(state.offlineMessage)}</span>
          <button type="button" id="retry-connection-btn" class="btn btn-secondary btn-sm">
            Retry
          </button>
        </div>
      `
      : "";

    rootElement.innerHTML = `
      <div class="app-shell">
        ${renderNavbar({ role: state.role, activePage: state.activePage })}
        <main class="main-content" id="page-container">
          ${offlineHtml}
          <div id="page-mount"></div>
        </main>
        <footer class="school-footer">
          Al-Noor Public School Records System &bull; GRE111 Application of ICT (CCP), Iqra University
        </footer>
        ${renderBottomNavigation({ role: state.role, activePage: state.activePage })}
      </div>
    `;

    rootElement.querySelectorAll("[data-role-switch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setRole(btn.getAttribute("data-role-switch"));
      });
    });

    rootElement.querySelectorAll("[data-nav-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigate(btn.getAttribute("data-nav-page"));
      });
    });

    rootElement.querySelector("#retry-connection-btn")?.addEventListener("click", () => {
      state.offlineMessage = "";
      render();
    });
  }

  function mountCurrentPage() {
    const mountEl = rootElement.querySelector("#page-mount");
    if (!mountEl) return;

    const callbacks = {
      onOfflineError: handleOfflineError,
      onNavigate: navigate
    };

    if (state.role === "parent") {
      createParentPortalPage(callbacks).mount(mountEl);
      return;
    }

    switch (state.activePage) {
      case "students":
        createStudentsPage(callbacks).mount(mountEl);
        break;
      case "attendance":
        createAttendancePage(callbacks).mount(mountEl);
        break;
      case "fees":
        createFeesPage(callbacks).mount(mountEl);
        break;
      case "dashboard":
      default:
        createDashboardPage(callbacks).mount(mountEl);
        break;
    }
  }

  function render() {
    renderShell();
    mountCurrentPage();
  }

  window.addEventListener("offline", () => {
    handleOfflineError(
      "You appear to be offline. Database reads and writes require an active connection to the Python API."
    );
  });

  window.addEventListener("online", () => {
    state.offlineMessage = "";
    render();
  });

  render();
}
