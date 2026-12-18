import { escapeHtml } from "../utils/validators.js";

const NAV_ICONS = {
  dashboard: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>`,
  students: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  attendance: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/></svg>`,
  fees: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
  settings: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  parent: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`
};

export const STAFF_TABS = [
  { id: "dashboard", label: "Dashboard", mobileLabel: "Summary", icon: "dashboard" },
  { id: "students", label: "Students", mobileLabel: "Students", icon: "students" },
  { id: "attendance", label: "Attendance", mobileLabel: "Attendance", icon: "attendance" },
  { id: "fees", label: "Fees", mobileLabel: "Fees", icon: "fees" },
  { id: "settings", label: "Settings", mobileLabel: "Settings", icon: "settings" }
];

export const PARENT_TABS = [
  { id: "parent", label: "Fee Status", mobileLabel: "Fee Status", icon: "parent" }
];

export function renderNavbar({ role, activePage, staffUser }) {
  const showStaffLinks = role === "staff" && Boolean(staffUser);
  const tabs = role === "staff" ? (showStaffLinks ? STAFF_TABS : []) : PARENT_TABS;

  const linksHtml = tabs
    .map(
      (tab) => `
      <button
        type="button"
        class="nav-link-btn ${activePage === tab.id ? "is-active" : ""}"
        data-nav-page="${escapeHtml(tab.id)}"
        aria-current="${activePage === tab.id ? "page" : "false"}"
      >
        ${NAV_ICONS[tab.icon]}
        <span>${escapeHtml(tab.label)}</span>
      </button>
    `
    )
    .join("");

  return `
    <header class="top-navbar">
      <div class="navbar-inner">
        <div class="brand-group">
          <img
            src="/favicon.svg"
            alt="Al-Noor Records Icon"
            class="brand-logo"
            width="40"
            height="40"
          />
          <div class="brand-text">
            <span class="brand-title">Al-Noor Public School Records</span>
            <span class="brand-subtitle">Attendance &amp; Fee Ledger System</span>
          </div>
        </div>

        <nav class="desktop-nav-links" aria-label="Primary Navigation">
          ${linksHtml}
        </nav>

        <div class="role-switcher" role="group" aria-label="Portal View Switcher">
          <button
            type="button"
            class="role-btn ${role === "parent" ? "is-active" : ""}"
            data-role-switch="parent"
          >
            Parent View
          </button>
          <button
            type="button"
            class="role-btn ${role === "staff" ? "is-active" : ""}"
            data-role-switch="staff"
          >
            Staff Admin
          </button>
        </div>
      </div>
    </header>
    <div class="demo-strip">
      ${
        role === "staff"
          ? staffUser
            ? `<span><strong>Staff Admin Signed In:</strong> ${escapeHtml(
                staffUser.full_name
              )} (${escapeHtml(
                staffUser.username
              )})</span> <button type="button" id="staff-logout-btn" class="chip-btn" style="margin-left:8px;">Sign Out</button>`
            : "<strong>Staff Authentication Required:</strong> Please sign in with your Staff Admin credentials to access school records and settings."
          : "<strong>Parent Fee-Status Portal:</strong> Public lookup using student roll numbers (e.g., AN-101)."
      }
    </div>
  `;
}
