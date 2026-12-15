import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import type { TextItem, TextStyle } from "pdfjs-dist/types/src/display/api";

export interface ExtractedText {
  id: string;
  pageIndex: number;
  itemIndex: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  fontFamily: string;
  fontName: string;
  fontFaceName: string;
  fontData?: Uint8Array;
  color: string;
  bold: boolean;
  italic: boolean;
  transform: number[];
}

export interface PageData {
  page: PDFPageProxy;
  text: ExtractedText[];
}

export interface PdfDocumentState {
  pdf: PDFDocumentProxy;
  bytes: Uint8Array;
  pages: PageData[];
  name: string;
}

export interface TextEdit {
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  bold: boolean;
  italic: boolean;
}

export interface Watermark {
  imageBytes: Uint8Array;
  mimeType: "image/png" | "image/jpeg";
  previewUrl: string;
  fileName: string;
  pixelWidth: number;
  pixelHeight: number;
  x: number;
  y: number;
  widthRatio: number;
  opacity: number;
}

export type PdfTextItem = TextItem;
export type PdfTextStyle = TextStyle;
