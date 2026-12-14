import type { PDFPageProxy } from "pdfjs-dist";
import { Util } from "pdfjs-dist";
import type { ExtractedText, PdfTextItem, PdfTextStyle } from "../types";

const complexScriptPattern = /[\u0600-\u06ff\u0750-\u077f\u0900-\u097f]/;

export function containsComplexScript(text: string): boolean {
  return complexScriptPattern.test(text);
}

export async function extractPageText(page: PDFPageProxy, pageIndex: number, scale: number): Promise<ExtractedText[]> {
  const content = await page.getTextContent();
  const viewport = page.getViewport({ scale });
  const styles = content.styles as Record<string, PdfTextStyle>;

  return content.items.flatMap((rawItem, itemIndex) => {
    if (!("str" in rawItem)) return [];
    const item = rawItem as PdfTextItem;
    const text = item.str;
    if (!text.trim()) return [];

    const style = styles[item.fontName];
    const fontObject: unknown = page.commonObjs.has(item.fontName) ? page.commonObjs.get(item.fontName) : undefined;
    const resolvedFontName = getFontName(fontObject) || item.fontName;
    const transform = Util.transform(viewport.transform, item.transform);
    const fontSize = Math.max(1, Math.hypot(transform[2], transform[3]));
    const ascent = style?.ascent ?? 0.8;
    const descent = style?.descent ?? -0.2;
    const height = Math.max(fontSize, fontSize * (ascent - descent));
    const family = style?.fontFamily || resolvedFontName || "sans-serif";
    const displayFontName = /^g_d\d+_f\d+$/i.test(resolvedFontName) ? family : resolvedFontName;
    const lowerName = `${resolvedFontName} ${family}`.toLowerCase();

    return [{
      id: `${pageIndex}-${itemIndex}`,
      pageIndex,
      itemIndex,
      text,
      x: transform[4],
      y: transform[5] - fontSize * ascent,
      width: Math.max(item.width * scale, fontSize * 0.25),
      height,
      fontSize,
      fontFamily: family,
      fontName: displayFontName,
      color: "#222222",
      bold: /bold|black|heavy|demi/.test(lowerName),
      italic: /italic|oblique/.test(lowerName),
      transform: [...item.transform]
    }];
  });
}

function getFontName(value: unknown): string | null {
  if (!value || typeof value !== "object" || !("name" in value)) return null;
  const name = value.name;
  return typeof name === "string" && name.trim() ? name : null;
}
