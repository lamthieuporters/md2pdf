# Mermaid and PlantUML Preview Design

## Goal

Add browser-only Mermaid and PlantUML rendering to Paperdown's live Markdown preview and printable PDF output without sending document content to an external diagram service.

## Scope

The first diagram release supports:

- Mermaid fenced code blocks using `mermaid` or `mmd`.
- PlantUML fenced code blocks using `plantuml` or `puml`.
- Browser-local diagram rendering.
- Responsive SVG output inside native Paperdown figure styling.
- Loading and actionable syntax-error states.
- Export of the already-rendered SVG through the isolated print iframe.
- Responsive preview and print-safe SVG sizing.

The first diagram release excludes:

- Remote PlantUML server support.
- Separated `.puml` files and `{{plantuml:...}}` includes.
- Diagram editing controls, zoom controls, pan controls, or source editing inside preview.
- Mermaid and PlantUML source execution outside the browser.
- Re-rendering diagrams inside the PDF iframe.

## Privacy and Renderer Choice

Mermaid is rendered locally with the `mermaid` browser package. PlantUML is rendered with a browser-compatible WASM package. Diagram source remains on the local page and is never sent to a remote server.

The PlantUML renderer may increase the production JavaScript or WASM bundle. If the selected package supports it, the implementation uses dynamic import and shared lazy initialization so normal documents without diagrams do not pay the renderer's initialization cost.

## Data Flow

1. A new marked extension recognizes fenced code blocks with Mermaid and PlantUML language identifiers.
2. Diagram fences become sanitized `<figure class="diagram-block" data-diagram-kind="..." data-diagram-source="...">` placeholders. Ordinary fenced code remains ordinary `<pre><code>`.
3. The source string is encoded with a reversible browser-safe representation before becoming an attribute. The implementation does not interpolate raw diagram source into HTML.
4. DOMPurify preserves only the required diagram element, class, and data attributes.
5. `MarkdownPreview` renders sanitized placeholders and then calls an asynchronous diagram pipeline after the HTML changes.
6. The pipeline decodes source, dynamically loads the required renderer, creates SVG, sanitizes that SVG, and replaces the placeholder content with a figure label and responsive SVG.
7. Syntax or renderer errors replace the loading state with an inline error block and the original escaped source.
8. `App` tracks diagram processing and blocks PDF preparation until rendering has completed or an error is visible.
9. `downloadPdf` clones the final SVG into its isolated iframe. It does not attach the original page, browser-extension overlays, or remote scripts.

## Component Responsibilities

- `src/lib/markdown.ts`: recognizes diagram fences, safely stores their source, sanitizes generated HTML, and continues to expose ordinary Markdown synchronously.
- `src/lib/diagrams.ts`: owns renderer loading, caching, Mermaid and PlantUML rendering, SVG sanitization, and a normalized error contract.
- `src/components/MarkdownPreview.tsx`: runs the diagram pipeline after HTML updates and exposes processing/error status to `App`.
- `src/App.tsx`: blocks download while diagrams render and displays a concise rendering error.
- `src/lib/pdf.ts`: waits for rendering readiness and exports the existing rendered diagram SVG.
- `src/styles.css`: styles native document figures, loading states, inline errors, responsive SVG, and print behavior.

## Visual Design

Diagrams use the same native technical-document language as tables and code blocks:

- A white figure with `#d8dee9` border and 10px radius.
- A compact uppercase label such as `MERMAID` or `PLANTUML`.
- SVG centered inside the figure with `max-width: 100%` and intrinsic aspect ratio.
- A subtle heading row and source caption only when needed.
- Horizontal scrolling on narrow preview screens if the initial SVG cannot be safely reduced.
- A yellow inline error panel with the renderer's concise message and an escaped source block.

Loading is represented with a neutral skeleton and explicit renderer name. It never appears in the PDF because export is disabled while diagrams are pending.

## Print Behavior

In print mode:

- Only the final sanitized SVG is present.
- Diagram figure loading and control labels are removed unless they are document content.
- SVG width is limited to 100% of the printable content area.
- SVG and its immediately preceding heading avoid splitting where possible.
- A too-tall diagram remains responsive and can flow or scale rather than being clipped.
- Browser extension overlays remain excluded by the isolated print iframe.

## Security and Error Handling

Diagram source is treated as untrusted input. It is encoded before insertion into HTML and decoded in a controlled function. Every generated SVG is sanitized with DOMPurify using a strict SVG profile. Script elements, event attributes, foreign objects, unsafe links, and nonessential renderer metadata are removed.

Renderer initialization errors, invalid diagram syntax, and timeouts produce explicit visible errors. No success-shaped placeholder is rendered. The original source remains available in an escaped `<pre>` error state. PDF export is blocked while any diagram is pending or failed.

## Testing

Add focused tests for:

- Mermaid aliases being recognized as diagram placeholders.
- PlantUML aliases being recognized as diagram placeholders.
- Diagram source round-tripping without raw HTML interpolation.
- DOMPurify stripping dangerous source markup and renderer SVG content.
- Correct renderer dispatch by diagram kind.
- Inline error state and source preservation after renderer failure.
- Preview status transitions through loading, rendered, and error states.
- Download remaining disabled while diagrams render or fail.
- Print clone containing rendered SVG and no extension overlay.

Final validation runs the complete test suite, strict TypeScript build, and a browser check with valid and invalid Mermaid and PlantUML examples.
