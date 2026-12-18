import { escapeHtml } from "../utils/validators.js";

const ICONS = {
  check: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
  clock: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
  alert: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
};

export function renderStatusBadge(status) {
  const normalized = String(status || "").trim();
  let tone = "neutral";
  let icon = "";

  if (normalized === "Paid" || normalized === "Present") {
    tone = "success";
    icon = ICONS.check;
  } else if (normalized === "Pending") {
    tone = "warning";
    icon = ICONS.clock;
  } else if (normalized === "Unpaid" || normalized === "Absent") {
    tone = "danger";
    icon = ICONS.alert;
  }

  return `<span class="status-badge status-badge--${tone}">${icon}<span>${escapeHtml(normalized)}</span></span>`;
}
