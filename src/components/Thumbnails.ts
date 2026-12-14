import type { PageData } from "../types";
import { renderPage } from "../lib/pdfRender";

export async function renderThumbnails(
  container: HTMLElement,
  pages: PageData[],
  activePage: number,
  onSelect: (index: number) => void
): Promise<void> {
  container.replaceChildren();
  for (let index = 0; index < pages.length; index += 1) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `thumbnail${index === activePage ? " active" : ""}`;
    item.setAttribute("aria-label", `Go to page ${index + 1}`);
    const canvas = document.createElement("canvas");
    const pageNumber = document.createElement("span");
    pageNumber.className = "thumbnail-number";
    pageNumber.textContent = String(index + 1).padStart(2, "0");
    item.append(canvas, pageNumber);
    item.addEventListener("click", () => onSelect(index));
    container.append(item);

    const baseViewport = pages[index].page.getViewport({ scale: 1 });
    await renderPage(pages[index], canvas, Math.min(112 / baseViewport.width, 0.18), 1);
  }
}
