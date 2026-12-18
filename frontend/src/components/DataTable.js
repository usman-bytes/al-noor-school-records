import { escapeHtml } from "../utils/validators.js";

/**
 * Render a responsive data table that automatically converts to stacked cards on mobile.
 */
export function renderDataTable({
  columns,
  rows,
  emptyMessage = "No matching records found."
}) {
  if (!rows || rows.length === 0) {
    return `<div class="empty-state">${escapeHtml(emptyMessage)}</div>`;
  }

  const headHtml = columns
    .map((col) => `<th scope="col">${escapeHtml(col.label)}</th>`)
    .join("");

  const bodyHtml = rows
    .map((row) => {
      const cells = columns
        .map((col) => {
          const content = col.render ? col.render(row) : escapeHtml(row[col.key]);
          const cls = col.numeric ? ' class="tabular-nums"' : "";
          return `<td data-label="${escapeHtml(col.label)}"${cls}>${content}</td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");

  return `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>${headHtml}</tr>
        </thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    </div>
  `;
}
