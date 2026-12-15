import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import type { ExtractedText, PageData, TextEdit } from "../types";

interface TextLine {
  centerY: number;
  fontSize: number;
  items: ExtractedText[];
}

export function buildReflowedDocument(pages: PageData[], edits: ReadonlyMap<string, TextEdit>): string {
  return pages.map((page) => {
    const texts = page.text.map((item) => {
      const edit = edits.get(item.id);
      return edit ? { ...item, text: edit.text } : item;
    });
    return reflowPageText(texts);
  }).filter(Boolean).join("\n\n");
}

export function reflowPageText(texts: ExtractedText[]): string {
  const sorted = [...texts].sort((first, second) => first.y - second.y || first.x - second.x);
  const lines: TextLine[] = [];

  for (const text of sorted) {
    if (!text.text.trim()) continue;
    const centerY = text.y + text.height / 2;
    const lastLine = lines[lines.length - 1];
    const lineTolerance = lastLine ? Math.max(3, Math.min(lastLine.fontSize, text.fontSize) * 0.45) : 0;
    if (lastLine && Math.abs(lastLine.centerY - centerY) <= lineTolerance) {
      lastLine.items.push(text);
      lastLine.fontSize = Math.max(lastLine.fontSize, text.fontSize);
    } else {
      lines.push({ centerY, fontSize: text.fontSize, items: [text] });
    }
  }

  return lines.map((line, index) => {
    const previous = lines[index - 1];
    const verticalGap = previous ? line.centerY - previous.centerY : 0;
    const paragraphBreak = previous && verticalGap > Math.max(previous.fontSize * 2, 24);
    const text = line.items.sort((first, second) => first.x - second.x).reduce((result, item, itemIndex, items) => {
      if (itemIndex === 0) return item.text.trim();
      const previousItem = items[itemIndex - 1];
      const gap = item.x - previousItem.x - previousItem.width;
      const needsSpace = gap > Math.max(1.5, Math.min(previousItem.fontSize, item.fontSize) * 0.14);
      return `${result}${needsSpace ? " " : ""}${item.text.trim()}`;
    }, "");
    return `${paragraphBreak ? "\n" : ""}${text}`;
  }).join("\n").trim();
}

export async function exportReflowedPdf(
  text: string,
  pageSize: { width: number; height: number },
  baseUrl: string
): Promise<Uint8Array> {
  if (!text.trim()) throw new Error("The document is empty. Add some text before downloading.");

  const response = await fetch(`${baseUrl}fonts/Roboto-Regular.woff`);
  if (!response.ok) throw new Error(`The bundled document font could not be loaded (${response.status}).`);
  const fontBytes = new Uint8Array(await response.arrayBuffer());
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const font = await document.embedFont(fontBytes, { subset: true });

  const width = Math.max(240, pageSize.width);
  const height = Math.max(240, pageSize.height);
  const margin = Math.min(54, width * 0.12, height * 0.12);
  const fontSize = 11;
  const lineHeight = 16;
  const contentWidth = Math.max(120, width - margin * 2);
  const pageDimensions: [number, number] = [width, height];
  let page = document.addPage(pageDimensions);
  let y = height - margin - fontSize;

  const addLine = (line: string): void => {
    if (y < margin + fontSize) {
      page = document.addPage(pageDimensions);
      y = height - margin - fontSize;
    }
    if (line) page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.13, 0.15, 0.18) });
    y -= lineHeight;
  };

  try {
    for (const paragraph of text.replace(/\r\n?/g, "\n").split("\n")) {
      if (!paragraph.trim()) {
        addLine("");
        continue;
      }
      for (const line of wrapParagraph(paragraph, font, fontSize, contentWidth)) addLine(line);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("DOCUMENT_FONT_MISSING_GLYPH")) {
      throw new Error("The document font does not support one or more characters. Remove those characters or use the PDF layout editor.");
    }
    throw error;
  }

  return document.save();
}

function wrapParagraph(paragraph: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const words = paragraph.trim().replace(/\s+/gu, " ").split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (measureText(font, candidate, fontSize) <= maxWidth) {
      currentLine = candidate;
      continue;
    }
    if (currentLine) lines.push(currentLine);
    currentLine = "";
    for (const fragment of splitLongWord(word, font, fontSize, maxWidth)) {
      if (currentLine) lines.push(currentLine);
      currentLine = fragment;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

function splitLongWord(word: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  if (measureText(font, word, fontSize) <= maxWidth) return [word];
  const fragments: string[] = [];
  let current = "";
  for (const character of [...word]) {
    const candidate = current + character;
    if (current && measureText(font, candidate, fontSize) > maxWidth) {
      fragments.push(current);
      current = character;
    } else {
      current = candidate;
    }
  }
  if (current) fragments.push(current);
  return fragments;
}

function measureText(font: PDFFont, text: string, fontSize: number): number {
  try {
    return font.widthOfTextAtSize(text, fontSize);
  } catch {
    throw new Error("DOCUMENT_FONT_MISSING_GLYPH");
  }
}
