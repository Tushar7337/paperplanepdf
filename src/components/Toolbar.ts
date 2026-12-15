export function toolbarMarkup(): string {
  return `
    <header class="topbar">
      <a class="brand" href="#" aria-label="Paperplane home"><span class="brand-mark">P</span><span>paperplane</span></a>
      <div class="topbar-actions">
        <button class="button button-quiet" id="upload-button" type="button"><span class="button-icon">＋</span> Open PDF</button>
        <button class="button button-quiet" id="document-mode-button" type="button" aria-pressed="false" disabled><span class="button-icon">▤</span> Edit as document</button>
        <button class="button button-quiet" id="watermark-button" type="button" disabled><span class="button-icon">◇</span> Logo</button>
        <button class="button button-quiet" id="undo-button" type="button" disabled><span class="button-icon">↶</span> Undo</button>
        <button class="button button-quiet reset-all-button" id="reset-all-button" type="button" aria-label="Reset all edits and watermarks" disabled><span class="button-icon">⟲</span> Reset all</button>
        <span class="toolbar-divider"></span>
        <button class="icon-button" id="zoom-out" type="button" aria-label="Zoom out">−</button>
        <span class="zoom-value" id="zoom-value">100%</span>
        <button class="icon-button" id="zoom-in" type="button" aria-label="Zoom in">+</button>
        <button class="button button-primary" id="download-button" type="button" disabled><span class="button-icon">↓</span> Download PDF</button>
      </div>
    </header>`;
}
