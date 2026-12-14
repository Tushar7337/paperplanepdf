import type { ExtractedText, TextEdit } from "../types";

export function renderTextLayer(
  layer: HTMLElement,
  texts: ExtractedText[],
  scale: number,
  selectedId: string | null,
  edits: Map<string, TextEdit>,
  onSelect: (id: string) => void
): void {
  layer.replaceChildren();
  for (const text of texts) {
    const span = document.createElement("button");
    span.type = "button";
    span.className = `text-hit${selectedId === text.id ? " is-selected" : ""}${edits.has(text.id) ? " is-edited" : ""}`;
    span.style.left = `${text.x * scale}px`;
    span.style.top = `${text.y * scale}px`;
    span.style.width = `${Math.max(text.width * scale, 4)}px`;
    span.style.height = `${Math.max(text.height * scale, 4)}px`;
    span.title = "Click to edit this text";
    span.setAttribute("aria-label", `Edit text: ${text.text}`);
    span.addEventListener("click", () => onSelect(text.id));
    layer.append(span);
  }
}
