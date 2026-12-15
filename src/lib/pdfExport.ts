import { PDFDocument, rgb } from "pdf-lib";
import type { ExtractedText, TextEdit, Watermark } from "../types";
import { matchFont } from "./fontMatch";

export interface ExportResult {
  bytes: Uint8Array;
  warnings: string[];
}

export async function exportPdf(
  sourceBytes: Uint8Array,
  edits: Map<string, TextEdit>,
  textById: Map<string, ExtractedText>,
  watermarks: Map<number, Watermark>
): Promise<ExportResult> {
  let document: PDFDocument;
  try {
    document = await PDFDocument.load(sourceBytes, { updateMetadata: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/encrypt|password/i.test(message)) {
      throw new Error("This PDF is encrypted or password-protected. Remove its protection before editing.");
    }
    throw new Error(`The PDF could not be opened for editing. ${message}`);
  }
  const warnings = new Set<string>();
  const pages = document.getPages();
  for (const [id, edit] of edits) {
    const original = textById.get(id);
    if (!original) continue;
    const page = pages[original.pageIndex];
    const fontChoice = await matchFont(
      document,
      original.fontName,
      edit.fontFamily,
      edit.bold,
      edit.italic,
      edit.text,
      original.fontData
    );
    if (fontChoice.warning) warnings.add(fontChoice.warning);
    const [red, green, blue] = hexToRgb(edit.color);
    const fontSize = Math.max(1, edit.fontSize);
    try {
      fontChoice.font.widthOfTextAtSize(edit.text, fontSize);
    } catch {
      throw new Error(`The selected font cannot encode all characters in "${edit.text}". Try a different font or simplify the text.`);
    }
    const width = Math.max(original.width, fontChoice.font.widthOfTextAtSize(edit.text, fontSize));
    const baselineY = original.transform[5];
    const x = original.transform[4];
    const coverHeight = Math.max(fontSize * 1.15, original.height);

    page.drawRectangle({
      x,
      y: baselineY - fontSize * 0.28,
      width: Math.max(width, fontSize * 0.3),
      height: coverHeight,
      color: rgb(1, 1, 1)
    });
    page.drawText(edit.text, {
      x,
      y: baselineY,
      size: fontSize,
      font: fontChoice.font,
      color: rgb(red, green, blue)
    });
    if (fontChoice.font.widthOfTextAtSize(edit.text, fontSize) > original.width) {
      warnings.add(`"${edit.text}" is wider than the original text area and may overlap nearby content.`);
    }
  }

  for (const [pageIndex, watermark] of watermarks) {
    const page = pages[pageIndex];
    if (!page) continue;
    const image = watermark.mimeType === "image/png"
      ? await document.embedPng(watermark.imageBytes)
      : await document.embedJpg(watermark.imageBytes);
    const width = page.getWidth() * watermark.widthRatio;
    const height = width * watermark.pixelHeight / watermark.pixelWidth;
    page.drawImage(image, {
      x: watermark.x,
      y: page.getHeight() - watermark.y - height,
      width,
      height,
      opacity: watermark.opacity
    });
  }

  return { bytes: await document.save(), warnings: [...warnings] };
}

function hexToRgb(color: string): [number, number, number] {
  const match = /^#?([0-9a-f]{6})$/i.exec(color);
  if (!match) return [0, 0, 0];
  const value = Number.parseInt(match[1], 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}
