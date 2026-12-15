import type { ExtractedText, TextEdit } from "../types";

export function editorMarkup(text: ExtractedText | null, edit: TextEdit | undefined): string {
  if (!text) {
    return `<div class="panel-empty"><div class="panel-empty-icon">Aa</div><h2>Select text to edit</h2><p>Click a text run in the PDF to adjust its content and style.</p><div class="panel-tip"><span>✦</span> Changes are applied only to the text you select.</div></div>`;
  }

  const fontFamily = edit?.fontFamily || text.fontName;
  const fontSize = edit?.fontSize || text.fontSize;
  const color = edit?.color || text.color;
  const bold = edit?.bold ?? text.bold;
  const italic = edit?.italic ?? text.italic;
  const value = edit?.text ?? text.text;

  return `
    <div class="panel-content">
      <div class="panel-topline"><span class="panel-eyebrow">EDIT TEXT</span><button class="close-selection" id="clear-selection" type="button" aria-label="Clear selection">×</button></div>
      <label class="field-label" for="edit-text">Text content <span class="enter-hint">Press Enter to apply</span></label>
      <textarea class="text-input" id="edit-text" rows="3" spellcheck="false">${escapeHtml(value)}</textarea>
      <div class="field-label font-label">Font</div>
      <select class="select-input" id="font-family">
        ${fontOptions(fontFamily, Boolean(text.fontData?.byteLength))}
      </select>
      <div class="field-row">
        <label class="field-group"><span class="field-label">Size</span><span class="size-input-wrap"><input id="font-size" type="number" min="1" max="200" step="0.5" value="${fontSize.toFixed(1)}"><span>pt</span></span></label>
        <label class="field-group"><span class="field-label">Color</span><span class="color-input-wrap"><input id="font-color" type="color" value="${validHex(color)}"><span id="color-label">${validHex(color).toUpperCase()}</span></span></label>
      </div>
      <div class="color-note">Color is approximated from the PDF; adjust it if needed.</div>
      <div class="format-row">
        <span class="field-label">Style</span>
        <div class="format-buttons">
          <button class="format-button${bold ? " active" : ""}" id="bold-toggle" type="button" aria-pressed="${bold}" aria-label="Bold"><strong>B</strong></button>
          <button class="format-button${italic ? " active" : ""}" id="italic-toggle" type="button" aria-pressed="${italic}" aria-label="Italic"><em>I</em></button>
        </div>
      </div>
      <div class="inline-warning hidden" id="complex-warning">Complex scripts such as Arabic and Devanagari may not render correctly in this version.</div>
      <div class="font-warning hidden" id="font-warning"></div>
      <div class="overflow-warning hidden" id="overflow-warning">This text is wider than the original area and may overlap nearby content.</div>
      <div class="panel-actions"><button class="button button-primary apply-button" id="apply-edit" type="button">Apply changes</button><button class="button button-outline" id="reset-edit" type="button" ${edit ? "" : "disabled"}>Reset</button></div>
    </div>`;
}

function fontOptions(current: string, hasEmbeddedFont: boolean): string {
  const options = [
    { value: current, label: `${current} (${hasEmbeddedFont ? "PDF font" : "closest match"})` },
    { value: "Helvetica", label: "Helvetica" },
    { value: "Times Roman", label: "Times New Roman" },
    { value: "Courier", label: "Courier" }
  ];
  const seen = new Set<string>();
  return options.map((option) => {
    if (seen.has(option.value.toLowerCase())) return "";
    seen.add(option.value.toLowerCase());
    return `<option value="${escapeHtml(option.value)}" ${option.value.toLowerCase() === current.toLowerCase() ? "selected" : ""}>${escapeHtml(option.label)}</option>`;
  }).join("");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character] || character);
}

function validHex(value: string): string {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : "#222222";
}
