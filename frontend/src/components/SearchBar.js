import { escapeHtml } from "../utils/validators.js";

export function renderSearchBar({
  id = "search-input",
  value = "",
  placeholder = "Search by roll number or student name...",
  ariaLabel = "Search records"
}) {
  return `
    <div class="search-box">
      <span class="search-icon" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
      </span>
      <input
        id="${escapeHtml(id)}"
        type="search"
        class="input"
        value="${escapeHtml(value)}"
        placeholder="${escapeHtml(placeholder)}"
        aria-label="${escapeHtml(ariaLabel)}"
      />
    </div>
  `;
}
