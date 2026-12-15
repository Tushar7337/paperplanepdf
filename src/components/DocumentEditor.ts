export function documentEditorMarkup(): string {
  return `
    <section class="document-editor hidden" id="document-editor" aria-label="Document-style editor">
      <header class="document-editor-header">
        <div class="document-editor-heading">
          <div>
            <span class="document-mode-eyebrow">DOCUMENT MODE</span>
            <h1>Reflowed document</h1>
          </div>
          <div class="document-editor-actions">
            <span class="document-word-count" id="document-word-count">0 words</span>
            <button class="button button-outline" id="reset-document-button" type="button">Restore extracted text</button>
          </div>
        </div>
        <p class="document-mode-warning" id="document-mode-warning" role="note">Text-only reflow: original images, logos, columns, font styling, and page layout are not kept. The downloaded PDF will be repaginated. Switch back to PDF layout to preserve the original appearance.</p>
        <p class="document-mode-hint">Edit the text below. Use Ctrl+Z (or ⌘Z) to undo while editing.</p>
      </header>
      <div class="document-paper-wrap">
        <label class="sr-only" for="document-text">Reflowed document text</label>
        <textarea class="document-paper" id="document-text" spellcheck="true" aria-describedby="document-mode-warning"></textarea>
      </div>
      <footer class="document-editor-footer">Your text stays on this device. Download PDF exports only the text shown above.</footer>
    </section>`;
}
