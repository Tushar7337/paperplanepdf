# Document-style editing workflow

Document mode is an optional, text-first editing path for PDFs that are difficult to revise one text run at a time. It runs in the browser and does not create or upload a DOCX file.

## User workflow

1. Open a PDF with selectable text.
2. Choose **Edit as document** in the top bar.
3. Review the extracted, reflowed text and make changes in the editor. Use the browser's undo shortcut (`Ctrl+Z` or `⌘Z`) while the editor is focused.
4. Choose **Restore extracted text** to discard document-mode changes and rebuild the text from the source PDF and any text edits made in PDF layout mode.
5. Choose **Download reflowed PDF** to create a new PDF with wrapped text and automatic page breaks.
6. Choose **PDF layout** to return to the original page viewer and its text selection and watermark tools.

## What is preserved

- Extractable text is ordered approximately by page position and reflowed into editable paragraphs.
- The reflowed PDF uses the first source page's dimensions and the bundled Roboto font.
- Files remain on the device; there is no server conversion or upload.
- The original PDF and its PDF-layout edits remain available when switching back to PDF layout.

## Limitations

- Document mode is not a DOCX conversion or a full word processor. It exports PDF directly.
- Images, company logos, columns, font styling, colors, and precise positioning are not carried over.
- Text order is inferred from PDF coordinates. Multi-column layouts, tables, unusual reading order, and scanned/image-only PDFs may not convert correctly.
- The new PDF is repaginated. Its text appearance and page breaks can differ from the source.
- Complex scripts such as Arabic and Devanagari are not supported in this version. Use PDF layout mode for those documents.
- Undo within the document editor uses the browser's standard keyboard shortcut. The toolbar's Undo applies only in PDF layout mode.

## Implementation flow

`src/lib/documentMode.ts` groups extracted text runs into approximate lines and paragraphs, then wraps and paginates the edited text with pdf-lib. `src/components/DocumentEditor.ts` provides the in-browser editing view. The document-mode notice explains the loss of source layout before export.
