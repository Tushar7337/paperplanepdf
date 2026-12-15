import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import type { PdfDocumentState, PageData } from "../types";
import { extractPageText } from "./textExtract";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export async function loadPdf(file: File): Promise<PdfDocumentState> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data: bytes.slice(), fontExtraProperties: true });
  const pdf = await loadingTask.promise;
  const pages: PageData[] = [];

  for (let pageIndex = 0; pageIndex < pdf.numPages; pageIndex += 1) {
    const page = await pdf.getPage(pageIndex + 1);
    pages.push({ page, text: await extractPageText(page, pageIndex, 1) });
  }

  return { pdf, bytes, pages, name: file.name };
}

export async function renderPage(
  pageData: PageData,
  canvas: HTMLCanvasElement,
  scale: number,
  pixelRatio = window.devicePixelRatio || 1
): Promise<void> {
  const viewport = pageData.page.getViewport({ scale });
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser could not create a canvas to render the PDF.");

  canvas.width = Math.ceil(viewport.width * pixelRatio);
  canvas.height = Math.ceil(viewport.height * pixelRatio);
  canvas.style.width = `${viewport.width}px`;
  canvas.style.height = `${viewport.height}px`;
  await pageData.page.render({
    canvasContext: context,
    viewport,
    transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0]
  }).promise;
}
