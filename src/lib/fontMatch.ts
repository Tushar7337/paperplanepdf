import { StandardFonts, type PDFFont, type PDFDocument } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

export interface FontChoice {
  font: PDFFont;
  displayName: string;
  warning?: string;
}

const fontBytes = new Map<string, Uint8Array>();

function chooseStandardFont(family: string, bold: boolean, italic: boolean): StandardFonts | null {
  const name = family.toLowerCase();
  const isHelvetica = /helvetica/.test(name);
  const isTimes = !/sans[- ]?serif/.test(name) && /times|serif|roman|garamond|georgia/.test(name);
  const isCourier = /courier|mono|typewriter/.test(name);
  if (!isHelvetica && !isTimes && !isCourier) return null;

  if (isTimes) {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (isCourier) {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

async function loadRoboto(bold: boolean, italic: boolean): Promise<Uint8Array> {
  const filename = `Roboto-${bold ? "Bold" : "Regular"}${italic ? "Italic" : ""}.woff`;
  const cached = fontBytes.get(filename);
  if (cached) return cached;

  const response = await fetch(`${import.meta.env.BASE_URL}fonts/${filename}`);
  if (!response.ok) throw new Error(`The bundled fallback font could not be loaded (${response.status}).`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  fontBytes.set(filename, bytes);
  return bytes;
}

export async function matchFont(
  document: PDFDocument,
  originalName: string,
  requestedFamily: string,
  bold: boolean,
  italic: boolean,
  replacementText: string
): Promise<FontChoice> {
  const family = requestedFamily.toLowerCase() === originalName.toLowerCase() ? originalName : requestedFamily;
  const standardFont = chooseStandardFont(family, bold, italic);
  if (standardFont) {
    const font = await document.embedFont(standardFont);
    const originalIsEquivalent = chooseStandardFont(originalName, bold, italic) !== null;
    return {
      font,
      displayName: standardFont,
      warning: originalIsEquivalent ? undefined : `“${originalName}” is approximated with ${standardFont}.`
    };
  }

  const bytes = await loadRoboto(bold, italic);
  document.registerFontkit(fontkit);
  const font = await document.embedFont(bytes, { subset: true });
  const normalized = originalName.replace(/^[A-Z]{6}\+/, "");
  const substitute = `Roboto${bold ? " Bold" : ""}${italic ? " Italic" : ""}`;
  if (unsupportedGlyphs(bytes, replacementText)) {
    throw new Error(`The bundled ${substitute} font does not contain every character in the replacement text.`);
  }
  return {
    font,
    displayName: substitute,
    warning: `“${normalized}” is not embedded as an editable font. Using ${substitute} instead.`
  };
}

function unsupportedGlyphs(bytes: Uint8Array, text: string): boolean {
  const characterSet = new Set(fontkit.create(bytes).characterSet);
  return [...text].some((character) => !characterSet.has(character.codePointAt(0) || 0));
}
