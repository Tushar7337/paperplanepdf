export function viewerMarkup(): string {
  return `
    <main class="workspace">
      <aside class="sidebar" aria-label="Page thumbnails">
        <div class="sidebar-heading"><span>Pages</span><span class="page-count" id="page-count"></span></div>
        <div id="thumbnails" class="thumbnails"></div>
      </aside>
      <section class="viewer-area" aria-label="PDF viewer">
        <div class="page-navigation">
          <button class="icon-button" id="prev-page" type="button" aria-label="Previous page" disabled>‹</button>
          <span id="page-indicator">No document</span>
          <button class="icon-button" id="next-page" type="button" aria-label="Next page" disabled>›</button>
        </div>
        <div class="viewer-scroll" id="viewer-scroll">
          <div class="empty-state" id="empty-state">
            <div class="empty-illustration"><div class="paper-icon">PDF</div><span class="spark spark-one">✦</span><span class="spark spark-two">✦</span></div>
            <h1>Make a quick edit</h1>
            <p>Open a PDF, click any text, and edit it right here.</p>
            <button class="button button-primary" id="empty-upload" type="button">Choose a PDF</button>
            <span class="drop-hint">or drag and drop a file anywhere</span>
          </div>
          <div class="loading-state hidden" id="loading-state"><span class="spinner"></span><span id="loading-label">Opening your PDF…</span></div>
          <div class="page-wrap hidden" id="page-wrap">
            <div class="page-frame" id="page-frame">
              <canvas id="page-canvas"></canvas>
              <div class="text-layer" id="text-layer"></div>
              <div class="edit-overlay-layer" id="edit-overlay-layer"></div>
            </div>
          </div>
        </div>
        <div class="privacy-note"><span class="privacy-lock">⌑</span> Your file never leaves your device.</div>
      </section>
      <aside class="settings-panel" id="settings-panel" aria-label="Text settings"></aside>
    </main>
    <input id="file-input" type="file" accept="application/pdf,.pdf" hidden />
    <input id="watermark-file-input" type="file" accept="image/png,image/jpeg,.png,.jpg,.jpeg" hidden />`;
}
