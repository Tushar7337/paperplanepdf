import type { PDFPageProxy } from "pdfjs-dist";
import { Util } from "pdfjs-dist";
import type { ExtractedText, PdfTextItem, PdfTextStyle } from "../types";

const complexScriptPattern = /[\u0600-\u06ff\u0750-\u077f\u0900-\u097f]/;

export function containsComplexScript(text: string): boolean {
  return complexScriptPattern.test(text);
}

export async function extractPageText(page: PDFPageProxy, pageIndex: number, scale: number): Promise<ExtractedText[]> {
  await page.getOperatorList();
  const content = await page.getTextContent();
  const viewport = page.getViewport({ scale });
  const styles = content.styles as Record<string, PdfTextStyle>;
  const fontCache = new Map<string, FontMetadata>();

  return content.items.flatMap((rawItem, itemIndex) => {
    if (!("str" in rawItem)) return [];
    const item = rawItem as PdfTextItem;
    const text = item.str;
    if (!text.trim()) return [];

    const style = styles[item.fontName];
    let font = fontCache.get(item.fontName);
    if (!font) {
      const fontObject: unknown = page.commonObjs.has(item.fontName) ? page.commonObjs.get(item.fontName) : undefined;
      font = getFontMetadata(fontObject, item.fontName, style?.fontFamily);
      fontCache.set(item.fontName, font);
    }
    const resolvedFontName = font.displayName;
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
      fontFaceName: font.faceName,
      fontData: font.data,
      color: "#222222",
      bold: font.bold || /bold|black|heavy|demi/.test(lowerName),
      italic: font.italic || /italic|oblique/.test(lowerName),
      transform: [...item.transform]
    }];
  });
}

interface FontMetadata {
  displayName: string;
  faceName: string;
  data?: Uint8Array;
  bold: boolean;
  italic: boolean;
}

function getFontMetadata(value: unknown, faceName: string, styleFamily?: string): FontMetadata {
  const properties = asRecord(value);
  const cssFontInfo = asRecord(properties?.cssFontInfo);
  const originalName = readString(properties, "name");
  const fallbackName = readString(properties, "fallbackName");
  const cssFamily = readString(cssFontInfo, "fontFamily");
  const displayName = [originalName, cssFamily, fallbackName, styleFamily, faceName]
    .find((name) => name && !/^g_d\d+_f\d+$/i.test(name)) || faceName;
  const fontBytes = properties?.data;

  return {
    displayName,
    faceName: readString(properties, "loadedName") || faceName,
    data: fontBytes instanceof Uint8Array && fontBytes.byteLength > 0 ? fontBytes.slice() : undefined,
    bold: properties?.bold === true,
    italic: properties?.italic === true
  };
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object") return undefined;
  return value as Record<string, unknown>;
}

function readString(record: Record<string, unknown> | undefined, key: string): string | undefined {
  const value = record?.[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}
