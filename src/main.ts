import "./style.css";
import { documentEditorMarkup } from "./components/DocumentEditor";
import { editorMarkup } from "./components/EditorBox";
import { renderTextLayer } from "./components/TextLayer";
import { toolbarMarkup } from "./components/Toolbar";
import { renderThumbnails } from "./components/Thumbnails";
import { viewerMarkup } from "./components/Viewer";
import { watermarkPanelMarkup } from "./components/WatermarkPanel";
import { exportPdf } from "./lib/pdfExport";
import { buildReflowedDocument, exportReflowedPdf } from "./lib/documentMode";
import { renderPage, loadPdf } from "./lib/pdfRender";
import { containsComplexScript } from "./lib/textExtract";
import type { ExtractedText, PdfDocumentState, TextEdit, Watermark } from "./types";

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) throw new Error("App root element is missing.");

root.innerHTML = `${toolbarMarkup()}${viewerMarkup()}${documentEditorMarkup()}<div class="toast hidden" id="toast" role="status"></div>`;

const $ = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing app element: ${selector}`);
  return element;
};

const fileInput = $("#file-input") as HTMLInputElement;
const pageCanvas = $("#page-canvas") as HTMLCanvasElement;
const textLayer = $("#text-layer");
const overlayLayer = $("#edit-overlay-layer");
const pageWrap = $("#page-wrap");
const emptyState = $("#empty-state");
const loadingState = $("#loading-state");
const viewerScroll = $("#viewer-scroll");
const toast = $("#toast");
const settingsPanel = $("#settings-panel");
const workspace = $(".workspace");
const documentEditor = $("#document-editor");
const documentTextInput = $("#document-text") as HTMLTextAreaElement;
const watermarkFileInput = $("#watermark-file-input") as HTMLInputElement;
const edits = new Map<string, TextEdit>();
const watermarks = new Map<number, Watermark>();
const watermarkUrls = new Set<string>();
interface UndoState {
  edits: Map<string, TextEdit>;
  watermarks: Map<number, Watermark>;
}
const undoStack: UndoState[] = [];
let documentState: PdfDocumentState | null = null;
let currentPage = 0;
let selectedId: string | null = null;
let watermarkSelected = false;
let documentModeActive = false;
let documentDraft: string | null = null;
let zoom = 1;
let toastTimer = 0;

function selectedText(): ExtractedText | null {
  if (!documentState || !selectedId) return null;
  return documentState.pages.flatMap((page) => page.text).find((text) => text.id === selectedId) || null;
}

function setBusy(isBusy: boolean, message = "Opening your PDF…"): void {
  loadingState.classList.toggle("hidden", !isBusy);
  $("#loading-label").textContent = message;
  emptyState.classList.add("hidden");
  pageWrap.classList.add("hidden");
  if (!isBusy && !documentState) emptyState.classList.remove("hidden");
  if (!isBusy && documentState) pageWrap.classList.remove("hidden");
}

function showToast(message: string, type: "error" | "success" | "info" = "info"): void {
  toast.textContent = message;
  toast.className = `toast toast-${type}`;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add("hidden"), 5500);
}

function updateDocumentWordCount(value: string): void {
  const wordCount = value.trim() ? value.trim().split(/\s+/u).length : 0;
  $("#document-word-count").textContent = `${wordCount} ${wordCount === 1 ? "word" : "words"}`;
}

function setDocumentMode(active: boolean): void {
  if (active && !documentState) return;
  if (active && documentDraft === null) {
    documentDraft = buildReflowedDocument(documentState!.pages, edits);
  }
  if (active && !documentDraft?.trim()) {
    showToast("This PDF has no selectable text to reflow. Scanned documents are not supported in document mode.", "error");
    return;
  }

  documentModeActive = active;
  $("#app").classList.toggle("document-mode", active);
  workspace.classList.toggle("hidden", active);
  documentEditor.classList.toggle("hidden", !active);
  const button = $("#document-mode-button");
  button.setAttribute("aria-pressed", String(active));
  button.innerHTML = active
    ? '<span class="button-icon">▧</span> PDF layout'
    : '<span class="button-icon">▤</span> Edit as document';
  const downloadButton = $("#download-button");
  downloadButton.innerHTML = active
    ? '<span class="button-icon">↓</span> Download reflowed PDF'
    : '<span class="button-icon">↓</span> Download PDF';
  if (active && documentDraft !== null) {
    documentTextInput.value = documentDraft;
    updateDocumentWordCount(documentDraft);
    documentTextInput.focus();
  }
  updateUndoButton();
}

async function openFile(file: File | undefined): Promise<void> {
  if (!file) return;
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    showToast("That file doesn’t look like a PDF. Choose a .pdf file.", "error");
    return;
  }

  setDocumentMode(false);
  documentDraft = null;
  $("#document-mode-button").setAttribute("disabled", "true");
  setBusy(true);
  $("#upload-button").setAttribute("disabled", "true");
  try {
    const loaded = await loadPdf(file);
    releaseWatermarkUrls();
    documentState = loaded;
    currentPage = 0;
    selectedId = null;
    watermarkSelected = false;
    edits.clear();
    watermarks.clear();
    undoStack.length = 0;
    updateUndoButton();
    $("#page-count").textContent = `${loaded.pdf.numPages}`;
    $("#download-button").removeAttribute("disabled");
    $("#document-mode-button").toggleAttribute(
      "disabled",
      loaded.pages.every((page) => page.text.length === 0)
    );
    $("#watermark-button").removeAttribute("disabled");
    $("#undo-button").setAttribute("disabled", "true");
    $("#page-count").setAttribute("aria-label", `${loaded.pdf.numPages} pages`);
    $("#empty-state").classList.add("hidden");
    await refreshViewer();
    const textCount = loaded.pages.reduce((sum, page) => sum + page.text.length, 0);
    if (textCount === 0) {
      showToast("This PDF has no selectable text. It may be a scanned document; scanned text cannot be edited in this version.", "error");
    } else {
      showToast(`Opened ${file.name} · ${loaded.pdf.numPages} page${loaded.pdf.numPages === 1 ? "" : "s"}`, "success");
    }
  } catch (error) {
    documentState = null;
    documentDraft = null;
    $("#document-mode-button").setAttribute("disabled", "true");
    releaseWatermarkUrls();
    watermarks.clear();
    undoStack.length = 0;
    updateUndoButton();
    setBusy(false);
    $("#download-button").setAttribute("disabled", "true");
    $("#watermark-button").setAttribute("disabled", "true");
    $("#undo-button").setAttribute("disabled", "true");
    $("#reset-all-button").setAttribute("disabled", "true");
    $("#thumbnails").replaceChildren();
    $("#settings-panel").innerHTML = editorMarkup(null, undefined);
    const message = error instanceof Error ? error.message : "The PDF could not be opened.";
    const encrypted = /password|encrypt/i.test(message);
    showToast(encrypted ? "This PDF is encrypted or password-protected. Remove its protection before opening it." : message, "error");
  } finally {
    $("#upload-button").removeAttribute("disabled");
    fileInput.value = "";
  }
}

async function refreshViewer(): Promise<void> {
  if (!documentState) return;
  setBusy(false);
  const pageData = documentState.pages[currentPage];
  if (!pageData) return;
  const viewport = pageData.page.getViewport({ scale: zoom });
  $("#page-frame").setAttribute("style", `width:${viewport.width}px;height:${viewport.height}px`);
  await renderPage(pageData, pageCanvas, zoom);
  if (selectedId && !edits.has(selectedId)) {
    const text = pageData.text.find((item) => item.id === selectedId);
    if (text) text.color = sampleTextColor(text, zoom) || text.color;
  }
  const scale = zoom;
  renderTextLayer(textLayer, pageData.text, scale, selectedId, edits, selectText);
  overlayLayer.replaceChildren();
  renderWatermarkPreview(watermarks.get(currentPage));
  renderEditedText(pageData.text, scale);
  $("#page-indicator").textContent = `Page ${currentPage + 1} of ${documentState.pdf.numPages}`;
  $("#prev-page").toggleAttribute("disabled", currentPage === 0);
  $("#next-page").toggleAttribute("disabled", currentPage >= documentState.pdf.numPages - 1);
  $("#zoom-value").textContent = `${Math.round(zoom * 100)}%`;
  renderSettingsPanel();
  await renderThumbnails($("#thumbnails"), documentState.pages, currentPage, (index) => {
    currentPage = index;
    selectedId = null;
    watermarkSelected = false;
    void refreshViewer();
  });
  $("#page-count").textContent = String(documentState.pdf.numPages);
}

function selectText(id: string): void {
  selectedId = id;
  watermarkSelected = false;
  void refreshViewer();
}

function renderSettingsPanel(): void {
  const text = selectedText();
  if (text && !watermarkSelected) {
    settingsPanel.innerHTML = editorMarkup(text, edits.get(text.id));
    bindEditor();
    return;
  }
  settingsPanel.innerHTML = watermarkPanelMarkup(
    currentPage,
    documentState?.pdf.numPages || 0,
    watermarks.get(currentPage)
  );
  bindWatermarkEditor();
}

function renderWatermarkPreview(watermark: Watermark | undefined): void {
  overlayLayer.querySelector(".watermark-preview")?.remove();
  if (!watermark || !documentState) return;
  const pageData = documentState.pages[currentPage];
  const viewport = pageData.page.getViewport({ scale: 1 });
  const width = viewport.width * watermark.widthRatio;
  const height = width * watermark.pixelHeight / watermark.pixelWidth;
  const preview = document.createElement("div");
  preview.className = "watermark-preview";
  preview.style.left = `${watermark.x * zoom}px`;
  preview.style.top = `${watermark.y * zoom}px`;
  preview.style.width = `${width * zoom}px`;
  preview.style.height = `${height * zoom}px`;
  preview.style.opacity = String(watermark.opacity);
  preview.setAttribute("aria-label", `Company logo watermark: ${watermark.fileName}. Drag to position.`);

  const image = document.createElement("img");
  image.src = watermark.previewUrl;
  image.alt = "Company logo watermark";
  image.draggable = false;
  preview.append(image);

  preview.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    selectedId = null;
    watermarkSelected = true;
    overlayLayer.querySelector(".inline-edit-input")?.remove();
    renderTextLayer(textLayer, pageData.text, zoom, null, edits, selectText);
    const pointerStartX = event.clientX;
    const pointerStartY = event.clientY;
    const startX = watermark.x;
    const startY = watermark.y;
    let historySaved = false;
    const move = (moveEvent: PointerEvent): void => {
      if (moveEvent.pointerId !== event.pointerId) return;
      if (!historySaved) {
        saveUndoState();
        historySaved = true;
      }
      const current = watermarks.get(currentPage);
      if (!current || !documentState) return;
      const pageViewport = documentState.pages[currentPage].page.getViewport({ scale: 1 });
      const imageWidth = pageViewport.width * current.widthRatio;
      const imageHeight = imageWidth * current.pixelHeight / current.pixelWidth;
      const x = clamp(startX + (moveEvent.clientX - pointerStartX) / zoom, 0, pageViewport.width - imageWidth);
      const y = clamp(startY + (moveEvent.clientY - pointerStartY) / zoom, 0, pageViewport.height - imageHeight);
      watermarks.set(currentPage, { ...current, x, y });
      preview.style.left = `${x * zoom}px`;
      preview.style.top = `${y * zoom}px`;
      preview.classList.add("is-dragging");
    };
    const finish = (upEvent: PointerEvent): void => {
      if (upEvent.pointerId !== event.pointerId) return;
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerup", finish);
      preview.classList.remove("is-dragging");
      if (historySaved) updateUndoButton();
      renderSettingsPanel();
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("pointerup", finish);
  });

  overlayLayer.append(preview);
}

function renderEditedText(texts: ExtractedText[], scale: number): void {
  for (const text of texts) {
    const edit = edits.get(text.id);
    if (!edit) continue;
    const display = document.createElement("div");
    display.className = "edited-text-preview";
    display.textContent = edit.text;
    display.style.left = `${text.x * scale}px`;
    display.style.top = `${text.y * scale}px`;
    display.style.minWidth = `${Math.max(text.width * scale, 6)}px`;
    display.style.minHeight = `${text.height * scale}px`;
    display.style.fontFamily = cssFontFamily(edit.fontFamily, text);
    display.style.fontSize = `${edit.fontSize * scale}px`;
    display.style.color = edit.color;
    display.style.fontWeight = edit.bold ? "700" : "400";
    display.style.fontStyle = edit.italic ? "italic" : "normal";
    overlayLayer.append(display);
  }
}

function bindWatermarkEditor(): void {
  const openImagePicker = (): void => watermarkFileInput.click();
  document.querySelector("#add-watermark")?.addEventListener("click", openImagePicker);
  document.querySelector("#replace-watermark")?.addEventListener("click", openImagePicker);

  const watermark = watermarks.get(currentPage);
  const sizeInput = document.querySelector<HTMLInputElement>("#watermark-size");
  const opacityInput = document.querySelector<HTMLInputElement>("#watermark-opacity");
  if (watermark && documentState && sizeInput && opacityInput) {
    let historySaved = false;
    const updateHistory = (): void => {
      if (!historySaved) {
        saveUndoState();
        historySaved = true;
      }
    };
    const finishHistory = (): void => {
      historySaved = false;
    };
    const pageViewport = documentState.pages[currentPage].page.getViewport({ scale: 1 });
    const updatePreviewAndPanel = (): void => {
      renderWatermarkPreview(watermarks.get(currentPage));
      updateUndoButton();
    };

    sizeInput.addEventListener("input", () => {
      updateHistory();
      const current = watermarks.get(currentPage);
      if (!current) return;
      const oldWidth = pageViewport.width * current.widthRatio;
      const oldHeight = oldWidth * current.pixelHeight / current.pixelWidth;
      const nextRatio = Number(sizeInput.value) / 100;
      const nextWidth = pageViewport.width * nextRatio;
      const nextHeight = nextWidth * current.pixelHeight / current.pixelWidth;
      watermarks.set(currentPage, {
        ...current,
        widthRatio: nextRatio,
        x: clamp(current.x + oldWidth / 2 - nextWidth / 2, 0, pageViewport.width - nextWidth),
        y: clamp(current.y + oldHeight / 2 - nextHeight / 2, 0, pageViewport.height - nextHeight)
      });
      $("#watermark-size-value").textContent = `${Math.round(nextRatio * 100)}%`;
      updatePreviewAndPanel();
    });
    opacityInput.addEventListener("input", () => {
      updateHistory();
      const current = watermarks.get(currentPage);
      if (!current) return;
      const opacity = Number(opacityInput.value) / 100;
      watermarks.set(currentPage, { ...current, opacity });
      $("#watermark-opacity-value").textContent = `${Math.round(opacity * 100)}%`;
      updatePreviewAndPanel();
    });
    sizeInput.addEventListener("change", finishHistory);
    opacityInput.addEventListener("change", finishHistory);
  }

  document.querySelector("#remove-watermark")?.addEventListener("click", () => {
    if (!watermarks.has(currentPage)) return;
    saveUndoState();
    watermarks.delete(currentPage);
    watermarkSelected = false;
    updateUndoButton();
    void refreshViewer();
    showToast(`Removed watermark from page ${currentPage + 1}.`, "success");
  });
}

async function addOrReplaceWatermark(file: File | undefined): Promise<void> {
  if (!file || !documentState) return;
  const extension = file.name.toLowerCase().split(".").pop();
  const mimeType = file.type === "image/png" || extension === "png"
    ? "image/png"
    : file.type === "image/jpeg" || extension === "jpg" || extension === "jpeg"
      ? "image/jpeg"
      : null;
  if (!mimeType) {
    showToast("Choose a PNG or JPEG logo. SVG and other image formats are not supported yet.", "error");
    watermarkFileInput.value = "";
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    showToast("The logo is too large. Choose an image smaller than 15 MB.", "error");
    watermarkFileInput.value = "";
    return;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const pixelWidth = bitmap.width;
    const pixelHeight = bitmap.height;
    bitmap.close();
    const imageBytes = new Uint8Array(await file.arrayBuffer());
    const previewUrl = URL.createObjectURL(new Blob([imageBytes], { type: mimeType }));
    watermarkUrls.add(previewUrl);

    const pageViewport = documentState.pages[currentPage].page.getViewport({ scale: 1 });
    const previous = watermarks.get(currentPage);
    const maxWidthRatio = Math.min(
      0.70,
      (pageViewport.height * 0.65 * pixelWidth) / (pageViewport.width * pixelHeight)
    );
    const widthRatio = Math.min(previous?.widthRatio ?? 0.28, maxWidthRatio);
    const width = pageViewport.width * widthRatio;
    const height = width * pixelHeight / pixelWidth;
    const centerX = previous ? previous.x + pageViewport.width * previous.widthRatio / 2 : pageViewport.width / 2;
    const previousHeight = previous
      ? pageViewport.width * previous.widthRatio * previous.pixelHeight / previous.pixelWidth
      : 0;
    const centerY = previous ? previous.y + previousHeight / 2 : pageViewport.height / 2;

    saveUndoState();
    watermarks.set(currentPage, {
      imageBytes,
      mimeType,
      previewUrl,
      fileName: file.name,
      pixelWidth,
      pixelHeight,
      widthRatio,
      x: clamp(centerX - width / 2, 0, pageViewport.width - width),
      y: clamp(centerY - height / 2, 0, pageViewport.height - height),
      opacity: previous?.opacity ?? 0.18
    });
    selectedId = null;
    watermarkSelected = true;
    updateUndoButton();
    await refreshViewer();
    showToast(previous ? "Company logo replaced on this page." : `Watermark added to page ${currentPage + 1}. Drag it to position it.`, "success");
  } catch (error) {
    showToast(error instanceof Error ? `The logo could not be loaded: ${error.message}` : "The logo could not be loaded.", "error");
  } finally {
    watermarkFileInput.value = "";
  }
}

function releaseWatermarkUrls(): void {
  for (const url of watermarkUrls) URL.revokeObjectURL(url);
  watermarkUrls.clear();
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}

function currentDraft(): TextEdit | null {
  const text = selectedText();
  if (!text) return null;
  return {
    text: ($("#edit-text") as HTMLTextAreaElement).value,
    fontFamily: ($("#font-family") as HTMLSelectElement).value,
    fontSize: Number(($("#font-size") as HTMLInputElement).value),
    color: ($("#font-color") as HTMLInputElement).value,
    bold: $("#bold-toggle").getAttribute("aria-pressed") === "true",
    italic: $("#italic-toggle").getAttribute("aria-pressed") === "true"
  };
}

function bindEditor(): void {
  const text = selectedText();
  if (!text) return;
  const editTextarea = $("#edit-text") as HTMLTextAreaElement;
  const fontSelect = $("#font-family") as HTMLSelectElement;
  const fontSizeInput = $("#font-size") as HTMLInputElement;
  const colorInput = $("#font-color") as HTMLInputElement;

  const updateInline = (): void => {
    const draft = currentDraft();
    if (!draft) return;
    renderTextLayer(textLayer, documentState!.pages[currentPage].text, zoom, selectedId, edits, selectText);
    const input = document.createElement("input");
    input.className = "inline-edit-input";
    input.type = "text";
    input.value = draft.text;
    input.setAttribute("aria-label", "Edit selected text inline");
    input.style.left = `${text.x * zoom}px`;
    input.style.top = `${text.y * zoom}px`;
    input.style.width = `${Math.max(text.width * zoom, 90)}px`;
    input.style.height = `${Math.max(text.height * zoom, 26)}px`;
    input.style.fontFamily = cssFontFamily(draft.fontFamily, text);
    input.style.fontSize = `${draft.fontSize * zoom}px`;
    input.style.color = draft.color;
    input.style.fontWeight = draft.bold ? "700" : "400";
    input.style.fontStyle = draft.italic ? "italic" : "normal";
    input.addEventListener("input", () => {
      editTextarea.value = input.value;
      updateOverflowWarning();
      updateComplexWarning(input.value);
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        $("#apply-edit").click();
      }
      if (event.key === "Escape") $("#clear-selection").click();
    });
    overlayLayer.querySelector(".inline-edit-input")?.remove();
    overlayLayer.append(input);
  };

  const updateOverflowWarning = (): void => {
    const draft = currentDraft();
    const warning = $("#overflow-warning");
    warning.classList.toggle("hidden", !draft || draft.text.length <= text.text.length * 1.35);
  };

  const updateComplexWarning = (value: string): void => {
    $("#complex-warning").classList.toggle("hidden", !containsComplexScript(text.text + value));
  };

  editTextarea.addEventListener("input", () => {
    updateInline();
    updateOverflowWarning();
    updateComplexWarning(editTextarea.value);
  });
  editTextarea.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      $("#apply-edit").click();
    }
  });
  fontSizeInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) {
      event.preventDefault();
      $("#apply-edit").click();
    }
  });
  fontSelect.addEventListener("change", updateInline);
  fontSizeInput.addEventListener("input", updateInline);
  colorInput.addEventListener("input", () => {
    $("#color-label").textContent = colorInput.value.toUpperCase();
    updateInline();
  });
  for (const id of ["bold-toggle", "italic-toggle"]) {
    const button = $(`#${id}`);
    button.addEventListener("click", () => {
      const active = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("active", active);
      updateInline();
    });
  }

  $("#apply-edit").addEventListener("click", () => {
    const draft = currentDraft();
    if (!draft || !Number.isFinite(draft.fontSize) || draft.fontSize <= 0) {
      showToast("Enter a valid font size greater than zero.", "error");
      return;
    }
    if (containsComplexScript(draft.text)) {
      $("#complex-warning").classList.remove("hidden");
      showToast("Complex scripts may not render correctly. Try Latin text for this version.", "error");
      return;
    }
    if (!draft.text.trim()) {
      showToast("Text cannot be empty. Use Reset to restore the original.", "error");
      return;
    }
    if (/[\r\n]/.test(draft.text)) {
      showToast("Replacement text must stay on one line in this version.", "error");
      return;
    }
    saveUndoState();
    edits.set(text.id, draft);
    updateUndoButton();
    void refreshViewer();
  });
  $("#reset-edit").addEventListener("click", () => {
    if (!edits.has(text.id)) return;
    saveUndoState();
    edits.delete(text.id);
    updateUndoButton();
    void refreshViewer();
  });
  $("#clear-selection").addEventListener("click", () => {
    selectedId = null;
    void refreshViewer();
  });
  updateInline();
  updateOverflowWarning();
  updateComplexWarning(editTextarea.value);
  const fontIsKnown = Boolean(text.fontData?.byteLength) || /helvetica|times|courier/i.test(text.fontName);
  $("#font-warning").textContent = fontIsKnown ? "" : `Original font “${text.fontName.replace(/^[A-Z]{6}\+/, "")}” may be substituted when exporting.`;
  $("#font-warning").classList.toggle("hidden", fontIsKnown);
}

function updateUndoButton(): void {
  $("#undo-button").toggleAttribute("disabled", documentModeActive || undoStack.length === 0);
  $("#reset-all-button").toggleAttribute("disabled", edits.size === 0 && watermarks.size === 0);
}

function sampleTextColor(text: ExtractedText, scale: number): string | null {
  const context = pageCanvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const ratio = window.devicePixelRatio || 1;
  const left = Math.max(0, Math.floor(text.x * scale * ratio));
  const top = Math.max(0, Math.floor(text.y * scale * ratio));
  const right = Math.min(pageCanvas.width, Math.ceil((text.x + text.width) * scale * ratio));
  const bottom = Math.min(pageCanvas.height, Math.ceil((text.y + text.height) * scale * ratio));
  if (right <= left || bottom <= top) return null;

  const pixels = context.getImageData(left, top, right - left, bottom - top).data;
  const colors = new Map<string, number>();
  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    if (red > 225 && green > 225 && blue > 225) continue;
    const key = [red, green, blue].map((channel) => Math.round(channel / 16) * 16).join(",");
    colors.set(key, (colors.get(key) || 0) + 1);
  }
  const mostCommon = [...colors.entries()].sort((first, second) => second[1] - first[1])[0];
  if (!mostCommon) return null;
  const [red, green, blue] = mostCommon[0].split(",").map((channel) => Math.min(255, Number(channel)));
  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function saveUndoState(): void {
  undoStack.push({
    edits: new Map(edits),
    watermarks: new Map([...watermarks].map(([page, watermark]) => [page, { ...watermark }]))
  });
  if (undoStack.length > 50) undoStack.shift();
}

function cssFontFamily(value: string, original?: ExtractedText): string {
  if (original && value.toLowerCase() === original.fontName.toLowerCase()) {
    return `"${original.fontFaceName.replace(/["\\]/g, "")}", ${cssFallback(value)}`;
  }
  return cssFallback(value);
}

function cssFallback(value: string): string {
  if (/times/i.test(value)) return '"Times New Roman", Georgia, serif';
  if (/courier|mono/i.test(value)) return '"Courier New", monospace';
  if (/helvetica|arial|sans/i.test(value)) return 'Arial, Helvetica, sans-serif';
  return `"${value.replace(/["\\]/g, "")}", Arial, sans-serif`;
}

function downloadBlob(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$("#upload-button").addEventListener("click", () => fileInput.click());
$("#empty-upload").addEventListener("click", () => fileInput.click());
$("#document-mode-button").addEventListener("click", () => setDocumentMode(!documentModeActive));
$("#reset-document-button").addEventListener("click", () => {
  if (!documentState) return;
  documentDraft = buildReflowedDocument(documentState.pages, edits);
  documentTextInput.value = documentDraft;
  updateDocumentWordCount(documentDraft);
  showToast("Restored extracted PDF text.", "success");
});
documentTextInput.addEventListener("input", () => {
  documentDraft = documentTextInput.value;
  updateDocumentWordCount(documentDraft);
});
$("#watermark-button").addEventListener("click", () => watermarkFileInput.click());
fileInput.addEventListener("change", () => void openFile(fileInput.files?.[0]));
watermarkFileInput.addEventListener("change", () => void addOrReplaceWatermark(watermarkFileInput.files?.[0]));
$("#undo-button").addEventListener("click", () => {
  const previous = undoStack.pop();
  if (!previous) return;
  edits.clear();
  for (const [key, value] of previous.edits) edits.set(key, value);
  watermarks.clear();
  for (const [page, watermark] of previous.watermarks) watermarks.set(page, watermark);
  selectedId = null;
  watermarkSelected = false;
  updateUndoButton();
  void refreshViewer();
});
$("#reset-all-button").addEventListener("click", () => {
  if (!edits.size && !watermarks.size) return;
  saveUndoState();
  edits.clear();
  watermarks.clear();
  selectedId = null;
  watermarkSelected = false;
  updateUndoButton();
  void refreshViewer();
});
$("#download-button").addEventListener("click", async () => {
  if (!documentState) return;
  const button = $("#download-button");
  button.setAttribute("disabled", "true");
  button.textContent = "Preparing…";
  try {
    if (documentModeActive) {
      const text = documentDraft || "";
      if (containsComplexScript(text)) {
        throw new Error("Arabic and Devanagari text may not render correctly in document mode. Use PDF layout mode for this document.");
      }
      const firstPage = documentState.pages[0]?.page.getViewport({ scale: 1 });
      if (!firstPage) throw new Error("The PDF page size could not be read.");
      const bytes = await exportReflowedPdf(text, { width: firstPage.width, height: firstPage.height }, import.meta.env.BASE_URL);
      downloadBlob(bytes, documentState.name.replace(/\.pdf$/i, "") + "-reflowed.pdf");
      showToast("Your reflowed PDF is ready to download.", "success");
      return;
    }
    const textById = new Map(documentState.pages.flatMap((page) => page.text.map((text) => [text.id, text] as const)));
    const result = await exportPdf(documentState.bytes, edits, textById, watermarks);
    const outputName = documentState.name.replace(/\.pdf$/i, "") + "-edited.pdf";
    downloadBlob(result.bytes, outputName);
    if (result.warnings.length) showToast(result.warnings.join(" "), "info");
    else showToast("Your edited PDF is ready to download.", "success");
  } catch (error) {
    showToast(error instanceof Error ? error.message : "The PDF could not be exported.", "error");
  } finally {
    button.innerHTML = documentModeActive
      ? '<span class="button-icon">↓</span> Download reflowed PDF'
      : '<span class="button-icon">↓</span> Download PDF';
    button.removeAttribute("disabled");
  }
});
$("#prev-page").addEventListener("click", () => {
  currentPage = Math.max(0, currentPage - 1);
  selectedId = null;
  void refreshViewer();
});
$("#next-page").addEventListener("click", () => {
  if (!documentState) return;
  currentPage = Math.min(documentState.pdf.numPages - 1, currentPage + 1);
  selectedId = null;
  void refreshViewer();
});
$("#zoom-in").addEventListener("click", () => {
  zoom = Math.min(2.5, Number((zoom + 0.1).toFixed(2)));
  void refreshViewer();
});
$("#zoom-out").addEventListener("click", () => {
  zoom = Math.max(0.5, Number((zoom - 0.1).toFixed(2)));
  void refreshViewer();
});
document.addEventListener("dragover", (event) => event.preventDefault());
document.addEventListener("drop", (event) => {
  event.preventDefault();
  void openFile(event.dataTransfer?.files[0]);
});
viewerScroll.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft" && documentState) {
    currentPage = Math.max(0, currentPage - 1);
    void refreshViewer();
  }
  if (event.key === "ArrowRight" && documentState) {
    currentPage = Math.min(documentState.pdf.numPages - 1, currentPage + 1);
    void refreshViewer();
  }
});
