# Paperdown — Markdown to PDF Converter

Paperdown is a browser-only Markdown editor with a live, print-ready preview. It parses Markdown with `marked`, sanitizes the generated HTML with DOMPurify, and uses the browser print engine for A4 PDF output.
Link: https://lamthieuporters.github.io/md2pdf/

## Install

Use Node.js 22.12 or newer.

```powershell
npm install
```

## Run locally

```powershell
npm run dev
```

Open the local URL printed by Vite.

## Production build

```powershell
npm test
npm run build
npm run preview
```

## How to use

1. Type or paste Markdown in the left editor.
2. Use **Paste from clipboard** to read text through the browser Clipboard API when permission is available.
3. Review the sanitized, A4-style preview on the right. It updates after a 300 ms debounce.
4. Select **Download PDF**.
5. In the browser print dialog, choose **Save as PDF** and keep the suggested `markdown-document` name.

The app has no backend and does not upload the document anywhere.

## PDF behavior

Paperdown uses native browser printing instead of canvas-based `html2pdf.js` export so PDF text and links remain selectable. Print CSS sets A4 portrait dimensions, 10 mm margins, and page-break guidance for headings, tables, code, blockquotes, and images.

The final file location is controlled by the browser. External image hosts must allow the browser to load their images.

## Supported Markdown

- H1-H6 headings
- Paragraphs
- Bold, italic, and strikethrough
- Ordered and unordered lists
- Tables
- Fenced and inline code
- Blockquotes
- Links and images
- Horizontal rules
- Mermaid diagrams
- PlantUML diagrams

## Diagrams

Mermaid and PlantUML fences render locally in the browser. No diagram source is sent to an external rendering service.

````markdown
```mermaid
flowchart TD
  Client --> API --> Database
```

```plantuml
@startuml
Alice -> Bob: Hello
@enduml
```
````

The aliases `mmd` and `puml` are also supported. Invalid diagram syntax remains visible in an inline error block, and PDF export is disabled until the source is fixed.

The PDF receives the already-sanitized SVG output from the preview. PlantUML uses its local browser engine with Wasm GC when available and a local JavaScript fallback otherwise.

## Project structure

```text
src/
  App.tsx
  components/
    Toolbar.tsx
    MarkdownEditor.tsx
    MarkdownPreview.tsx
  lib/
    markdown.ts
    pdf.ts
  styles.css
```

## Privacy and security

Markdown is parsed locally. DOMPurify removes scripts, event-handler attributes, and unsafe URI schemes before HTML reaches the preview.

## Future improvements

- Ready-made Markdown templates
- Dark mode
- Automatic table of contents
- PDF page numbers and repeated headers/footers
- Section numbering and document metadata
- Mermaid and PlantUML diagrams
- Syntax highlighting
- Optional Puppeteer backend for automatic, print-engine-quality PDF downloads
