# Paperdown Markdown to PDF Converter Design

## Goal

Build a browser-only React, Vite, and strict TypeScript application that turns Markdown into a polished A4-style preview and downloads the rendered result as a PDF. The product is visually original and uses the referenced VS Code extension only as a feature-level formatting reference for professional technical documents.

## Scope

The first version includes:

- A desktop 50/50 editor and preview layout.
- A stacked layout below 900px.
- Direct typing and pasting into the Markdown textarea.
- A “Paste from clipboard” action using `navigator.clipboard.readText()`.
- A “Clear” action.
- A debounced 300 ms live preview.
- Markdown heading, paragraph, emphasis, strike-through, list, table, code, blockquote, link, image, and horizontal-rule support.
- XSS sanitization with DOMPurify.
- A4 portrait PDF export through the browser print dialog.
- Loading and actionable error states.
- A default output name of `markdown-document.pdf`.

The first version excludes:

- Markdown file upload.
- A backend or server-side rendering.
- PlantUML, Mermaid, TOC generation, section numbering, custom document attributes, and repeated page headers/footers.
- A promise of pixel-identical browser preview and PDF output.

## Visual Design

The application is named “Paperdown”. Its visual language uses deep indigo and teal accents, a cool gray workspace, white document surfaces, restrained shadows, rounded controls, and technical-document typography.

The top bar contains the product identity, “Paste from clipboard”, “Clear”, and the primary “Download PDF” action. The main workspace is split evenly on desktop. On small screens, the editor and preview stack vertically.

The editor is a monospace textarea with a compact title and live character count. The preview is a centered white document with a maximum width near 820px, generous A4-like padding, and a subtle shadow. Export uses the same document node and CSS so the PDF matches the preview as closely as practical.

## Architecture and Data Flow

- `App.tsx` owns the raw Markdown, debounced Markdown, rendered HTML, PDF loading state, and user-facing errors.
- `Toolbar.tsx` renders application actions and receives callbacks rather than owning application state.
- `MarkdownEditor.tsx` renders the controlled textarea and character count.
- `MarkdownPreview.tsx` exposes the A4 document node through a forwarded ref and renders sanitized HTML.
- `src/lib/markdown.ts` configures `marked` for GFM, synchronously parses Markdown, and sanitizes the result with DOMPurify.
- `src/lib/pdf.ts` prepares the document title, waits for images, adds a print-mode class, and calls the browser Print API.

The primary flow is:

1. The user types or pastes Markdown.
2. `App.tsx` debounces the value for 300 ms.
3. `markdownToHtml` parses and sanitizes the debounced input.
4. `MarkdownPreview` updates in real time with safe HTML.
5. Download opens the browser print dialog with only the preview document visible.
6. The user selects the browser's “Save as PDF” destination.

## PDF Rendering

Print CSS shares the preview document styles. It hides the editor, toolbar, and preview chrome; sets an A4 portrait `@page`; applies 10 mm margins; and uses page-break avoidance around headings, tables, code blocks, images, and blockquotes. The suggested print title is `markdown-document`.

The PDF is produced by the browser print engine, so its text and links remain selectable and pagination is more faithful to CSS print layout. This requires the user to choose “Save as PDF” in the print dialog, and the browser controls the final save location. A future Puppeteer-based backend can automate the same print-quality workflow and direct download.

## Security and Error Handling

Only DOMPurify-sanitized output is inserted into the preview. Unsafe elements, event attributes, and dangerous URI schemes are removed. Clipboard access failures are reported clearly and never hidden. Markdown and PDF errors produce visible, actionable messages and do not leave controls in a loading state.

PDF preparation waits for document images to load with a timeout. Temporary print classes and the original document title are restored after the print call or failure. The Download PDF action is disabled while print preparation is active.

## Testing and Validation

Add focused tests for:

- Markdown parsing of required block and inline features.
- Sanitization of script tags and unsafe event/URI attributes.
- The 300 ms debounce behavior at the application boundary.
- Clipboard success and failure feedback.
- Clear behavior.
- PDF print helper invocation, browser title restoration, and error propagation.

Final validation must run strict TypeScript checking, the test suite, and a production Vite build.
