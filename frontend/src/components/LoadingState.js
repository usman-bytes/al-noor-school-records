import { escapeHtml } from "../utils/validators.js";

export function renderLoadingState(message = "Loading school records...") {
  return `
    <div class="loading-box" role="status" aria-live="polite">
      <div class="spinner" aria-hidden="true"></div>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}
