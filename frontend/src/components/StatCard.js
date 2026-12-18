import { escapeHtml } from "../utils/validators.js";

export function renderStatCard({
  label,
  value,
  caption = "",
  iconSvg = "",
  featured = false
}) {
  return `
    <article class="stat-card ${featured ? "is-featured" : ""}">
      <div class="stat-header">
        <span class="stat-label">${escapeHtml(label)}</span>
        <span class="stat-icon" aria-hidden="true">${iconSvg}</span>
      </div>
      <div class="stat-value tabular-nums">${escapeHtml(value)}</div>
      ${caption ? `<p class="stat-caption">${escapeHtml(caption)}</p>` : ""}
    </article>
  `;
}
