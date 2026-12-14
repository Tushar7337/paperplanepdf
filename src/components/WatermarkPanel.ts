import type { Watermark } from "../types";

export function watermarkPanelMarkup(pageIndex: number, pageCount: number, watermark?: Watermark): string {
  const pageNumber = pageIndex + 1;
  const content = watermark
    ? `
      <div class="watermark-logo-card">
        <div class="watermark-logo-preview"><img src="${escapeAttribute(watermark.previewUrl)}" alt="Current company logo"></div>
        <div class="watermark-logo-name" title="${escapeAttribute(watermark.fileName)}">${escapeHtml(watermark.fileName)}</div>
        <button class="button button-outline replace-logo-button" id="replace-watermark" type="button">Replace logo</button>
      </div>
      <label class="watermark-control">
        <span class="watermark-control-label">Size <strong id="watermark-size-value">${Math.round(watermark.widthRatio * 100)}%</strong></span>
        <input id="watermark-size" type="range" min="1" max="70" step="1" value="${Math.round(watermark.widthRatio * 100)}">
      </label>
      <label class="watermark-control">
        <span class="watermark-control-label">Opacity <strong id="watermark-opacity-value">${Math.round(watermark.opacity * 100)}%</strong></span>
        <input id="watermark-opacity" type="range" min="5" max="60" step="1" value="${Math.round(watermark.opacity * 100)}">
      </label>
      <p class="watermark-tip">Drag the logo on the page to position it. This watermark is on page ${pageNumber} only.</p>
      <button class="button button-outline remove-watermark" id="remove-watermark" type="button">Remove watermark</button>`
    : `
      <div class="watermark-empty">
        <div class="watermark-empty-icon">LOGO</div>
        <p>No company logo on this page yet.</p>
        <button class="button button-primary" id="add-watermark" type="button">Choose company logo</button>
      </div>
      <p class="watermark-tip">The logo will be added to page ${pageNumber} of ${pageCount}. You can resize it, drag it into position, or replace it when your company changes.</p>`;

  return `
    <div class="panel-content watermark-panel">
      <div class="panel-topline"><span class="panel-eyebrow">COMPANY WATERMARK</span></div>
      <span class="watermark-page-label">PAGE ${pageNumber} OF ${pageCount}</span>
      <h2 class="watermark-heading">${watermark ? "Logo watermark" : "Add a company logo"}</h2>
      ${content}
    </div>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character] || character);
}

function escapeAttribute(value: string): string {
  return escapeHtml(value);
}
