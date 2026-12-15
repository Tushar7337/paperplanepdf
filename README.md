# Paperplane PDF Text Editor

A browser-based PDF text editor for making simple text changes. PDF files are read, rendered, and exported locally in the browser; this app does not upload documents to a server.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Choose or drop a PDF, click a text run, edit its content or basic styling, press **Enter** or click **Apply changes**, then download the PDF.

For a text-first alternative, choose **Edit as document** after opening a PDF. This reflows extracted text into an in-browser editor and exports a newly paginated PDF. It does not create a DOCX file or preserve the source layout. See [DOCUMENT_MODE_WORKFLOW.md](./DOCUMENT_MODE_WORKFLOW.md).

## Build and preview

```sh
npm run build
npm run preview
```

The static site is generated in `dist/`.

## Deploy

### Cloudflare Pages

Create a Pages project from this repository and set:

- Build command: `npm run build`
- Build output directory: `dist`

### GitHub Pages

The included GitHub Actions workflow deploys the `main` branch on every push. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The build uses `/paperplanepdf/` as Vite's base path. For a differently named repository, update the `VITE_BASE_PATH` in `.github/workflows/deploy.yml`.

## Version 2: company logo watermark

After opening a PDF, choose **Logo** to add a PNG or JPEG logo to the current page. The preview starts centered; drag it on the page to position it, then use the right panel to change its size and opacity. **Replace logo** swaps the current page's image while keeping its placement and styling where possible. Download exports the watermark into the PDF. On multi-page documents, add or replace the watermark on each page separately.

Logo images are processed in the browser and are never uploaded.

## Text-editing limits

- The editor replaces text by painting a white rectangle over the original and drawing new text. It does not remove original text from a PDF's content stream, and the original text may remain recoverable by copying/searching the document.
- Embedded fonts are reused when PDF.js can extract them and they contain the replacement characters. Missing subset glyphs use a standard or bundled Roboto fallback, with a warning.
- Replacement font metrics and color are approximations when a fallback is needed. The cover is white and may not blend with colored or textured backgrounds. Long text stays on one line and can overlap nearby content.
- Scanned/image-only documents have no selectable text. Password-protected PDFs cannot be opened. Complex scripts are unsupported; Latin text is the intended scope.
- Latin characters supported by the selected font can be edited. Missing glyphs produce a clear export error.
- Document mode is text-only. Images, logos, columns, and original styling are not carried into its reflowed PDF; use PDF layout mode when preserving appearance matters.

All document processing happens on the user's device. A static host serves only the application files.
