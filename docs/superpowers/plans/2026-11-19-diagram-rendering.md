# Diagram Rendering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render Mermaid and PlantUML fenced blocks locally in the Paperdown preview and include their sanitized SVG output in printable PDFs.

**Architecture:** Marked emits safe diagram placeholders synchronously; `MarkdownPreview` asynchronously renders them to sanitized SVG through lazy-loaded browser renderers. Download remains unavailable during diagram processing and exports the finished SVG clone through the existing isolated print iframe.

**Tech Stack:** React, marked, DOMPurify, Mermaid, `@plantuml/core` browser/WASM renderer, Vitest, Testing Library, TypeScript strict.

---

## File Map

- Modify: `package.json` to add diagram renderers.
- Modify: `src/lib/markdown.ts` to emit safe diagram placeholders.
- Modify: `src/lib/markdown.test.ts` to test alias recognition and safe encoding.
- Create: `src/lib/diagrams.ts` to own async rendering and SVG sanitization.
- Create: `src/lib/diagrams.test.ts` to test dispatch, sanitization, caching, and normalized errors.
- Modify: `src/components/MarkdownPreview.tsx` to process placeholders and report status.
- Create or modify: `src/components/MarkdownPreview.test.tsx` for loading/success/error rendering.
- Modify: `src/components/Toolbar.tsx` to disable download while diagram processing or failed.
- Modify: `src/App.tsx` to integrate diagram readiness.
- Modify: `src/App.test.tsx` to verify export gating.
- Modify: `src/lib/pdf.ts` to reject unresolved diagram placeholders and clone rendered SVG.
- Modify: `src/styles.css` for figure, loading, error, responsive SVG, and print styles.
- Modify: `README.md` to document diagram syntax, privacy, and limitations.

### Task 1: Add Renderer Dependencies and Confirm Browser APIs

**Files:**
- Modify: `package.json`
- Test: run the package imports in Vitest

- [ ] **Step 1: Install browser-local diagram packages**

Use Mermaid for browser rendering and the official `@plantuml/core` MIT package. Its current browser exports are `renderToString`, `render`, `ready`, and `isWasmGCSupported` from `@plantuml/core/plantuml-wasm.js`. It requires `viz-global.js` and its companion assets to be available locally.

```powershell
npm install mermaid @plantuml/core@1.2026.10
```

- [ ] **Step 2: Add smoke tests for both package exports**

```ts
it("loads diagram renderer entry points", async () => {
  const mermaidModule = await import("mermaid");
  const plantUmlModule = await import("@plantuml/core/plantuml-wasm.js");

  expect(mermaidModule.default).toBeDefined();
  expect(typeof plantUmlModule.renderToString).toBe("function");
  expect(typeof plantUmlModule.isWasmGCSupported).toBe("function");
});
```

The WASM entry is tested in a browser-capable environment. If the runtime does not support Wasm GC, dynamic import falls back to the package's JavaScript `@plantuml/core/plantuml.js` entry while remaining local.

- [ ] **Step 3: Run the smoke test**

Run: `npm test -- --run src/lib/diagrams.test.ts`

Expected: both dynamic imports load without server or browser-network access.

### Task 2: Emit Safe Diagram Placeholders from Markdown

**Files:**
- Modify: `src/lib/markdown.test.ts`
- Modify: `src/lib/markdown.ts`

- [ ] **Step 1: Add failing alias and round-trip tests**

```ts
it.each(["mermaid", "mmd"])("renders %s fences as Mermaid placeholders", (language) => {
  const source = `flowchart TD\n  A[Client] --> B[API]`;
  const html = markdownToHtml(`\`\`\`${language}\n${source}\n\`\`\``);
  const document = new DOMParser().parseFromString(html, "text/html");
  const figure = document.querySelector(".diagram-block");

  expect(figure?.getAttribute("data-diagram-kind")).toBe("mermaid");
  expect(decodeDiagramSource(figure?.getAttribute("data-diagram-source") ?? "")).toBe(source);
  expect(document.querySelector("pre > code")).toBeNull();
});

it.each(["plantuml", "puml"])("renders %s fences as PlantUML placeholders", (language) => {
  const source = "@startuml\nAlice -> Bob\n@enduml";
  const html = markdownToHtml(`\`\`\`${language}\n${source}\n\`\`\``);
  const document = new DOMParser().parseFromString(html, "text/html");
  const figure = document.querySelector(".diagram-block");

  expect(figure?.getAttribute("data-diagram-kind")).toBe("plantuml");
  expect(decodeDiagramSource(figure?.getAttribute("data-diagram-source") ?? "")).toBe(source);
});
```

- [ ] **Step 2: Run the tests to verify failure**

Run: `npm test -- --run src/lib/markdown.test.ts`

Expected: fail because `data-diagram-kind` is absent.

- [ ] **Step 3: Add diagram fence rendering**

Register a marked renderer extension for `code` tokens:

```ts
type DiagramKind = "mermaid" | "plantuml";

function normalizeDiagramKind(language: string): DiagramKind | null { ... }
function encodeDiagramSource(source: string): string { ... }
export function decodeDiagramSource(encoded: string): string { ... }

marked.use({
  renderer: {
    code(token) {
      const kind = normalizeDiagramKind(token.lang ?? "");
      if (!kind) {
        return false;
      }

      return `<figure class="diagram-block diagram-loading"
        data-diagram-kind="${kind}"
        data-diagram-source="${encodeDiagramSource(token.text)}"
        aria-busy="true">
        <div class="diagram-placeholder">Rendering ${kind}…</div>
      </figure>`;
    },
  },
});
```

Use `encodeURIComponent(source)` or TextEncoder/Base64 helpers; never concatenate source directly into markup. Keep the existing ordinary-code language metadata step.

DOMPurify must allow `data-diagram-kind`, `data-diagram-source`, `aria-busy`, and SVG-safe output only at the appropriate stage.

- [ ] **Step 4: Run parser tests**

Run: `npm test -- --run src/lib/markdown.test.ts`

Expected: all existing Markdown and new diagram tests pass.

### Task 3: Implement Async Diagram Rendering

**Files:**
- Create: `src/lib/diagrams.test.ts`
- Create: `src/lib/diagrams.ts`

- [ ] **Step 1: Write failing dispatch and sanitization tests**

```ts
it.each([
  ["mermaid", "renderMermaid"],
  ["plantuml", "renderPlantUml"],
] as const)("dispatches %s to the correct renderer", async (kind, functionName) => {
  const svg = '<svg><text>Safe</text><script>alert(1)</script></svg>';
  const renderers = {
    renderMermaid: vi.fn().mockResolvedValue(svg),
    renderPlantUml: vi.fn().mockResolvedValue(svg),
  };

  const result = await renderDiagram(kind, "source", renderers);

  expect(renderers[functionName]).toHaveBeenCalledWith("source");
  expect(result).toContain("<svg");
  expect(result).not.toContain("<script");
});
```

Add a failure test:

```ts
it("normalizes renderer failures", async () => {
  const renderers = {
    renderMermaid: vi.fn().mockRejectedValue(new Error("bad syntax")),
    renderPlantUml: vi.fn(),
  };

  await expect(renderDiagram("mermaid", "invalid", renderers)).rejects.toThrow(
    "Could not render Mermaid: bad syntax",
  );
});
```

- [ ] **Step 2: Run renderer tests to verify failure**

Run: `npm test -- --run src/lib/diagrams.test.ts`

Expected: fail because `./diagrams` is missing.

- [ ] **Step 3: Implement renderer modules**

Define:

```ts
export type DiagramKind = "mermaid" | "plantuml";

export type DiagramRenderers = {
  renderMermaid(source: string): Promise<string>;
  renderPlantUml(source: string): Promise<string>;
};

export async function renderDiagram(
  kind: DiagramKind,
  source: string,
  renderers: DiagramRenderers = browserRenderers,
): Promise<string>;
```

Implement `browserRenderers` with lazy dynamic imports and one shared initialization promise per renderer. Configure Mermaid with `startOnLoad: false`, `securityLevel: "strict"`, and a deterministic unique render id. For PlantUML, import `@plantuml/core/plantuml-wasm.js` on Wasm-GC-capable browsers, call `ready()`, and wrap its callback-based `renderToString(lines, onSuccess, onError)` in a Promise. Import `@plantuml/core/viz-global.js` and make its `Viz` export available to the PlantUML runtime as documented by the package. Fall back to `@plantuml/core/plantuml.js` with the same callback Promise for browsers without Wasm GC.

Sanitize returned SVG separately:

```ts
DOMPurify.sanitize(svg, {
  USE_PROFILES: { svg: true, svgFilters: true },
  FORBID_TAGS: ["script", "foreignObject"],
});
```

Reject empty or non-SVG results. Normalize errors without exposing stack traces.

- [ ] **Step 4: Run diagram library tests**

Run: `npm test -- --run src/lib/diagrams.test.ts`

Expected: dispatch, sanitization, and error normalization tests pass.

### Task 4: Render Diagrams in the Preview

**Files:**
- Create: `src/components/MarkdownPreview.test.tsx`
- Modify: `src/components/MarkdownPreview.tsx`

- [ ] **Step 1: Add failing preview tests**

```ts
it("replaces a diagram placeholder with sanitized SVG", async () => {
  const render = vi.fn().mockResolvedValue("<svg><text>Rendered</text></svg>");
  const html = createDiagramPlaceholder("mermaid", "flowchart TD\nA-->B");

  render(<MarkdownPreview html={html} isUpdating={false} renderDiagramSvg={render} />);

  expect(await screen.findByText("Rendered")).toBeInTheDocument();
  expect(document.querySelector('[aria-busy="true"]')).not.toBeInTheDocument();
});

it("shows source and a clear message when rendering fails", async () => {
  const render = vi.fn().mockRejectedValue(new Error("Could not render Mermaid: bad syntax"));
  const html = createDiagramPlaceholder("mermaid", "invalid");

  render(<MarkdownPreview html={html} isUpdating={false} renderDiagramSvg={render} />);

  expect(await screen.findByRole("alert")).toHaveTextContent("bad syntax");
  expect(screen.getByText("invalid")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run preview tests to verify failure**

Run: `npm test -- --run src/components/MarkdownPreview.test.tsx`

Expected: fail because preview diagram props/status callbacks do not exist.

- [ ] **Step 3: Implement preview pipeline**

Add props:

```ts
type DiagramStatus = {
  pending: number;
  errors: string[];
};

type MarkdownPreviewProps = {
  html: string;
  isUpdating: boolean;
  onDiagramStatusChange?: (status: DiagramStatus) => void;
};
```

Use an internal article ref plus an effect keyed by `html`. Query only `.diagram-block[data-diagram-kind][data-diagram-source]`. Mark each figure busy, render sequentially or with a small shared concurrency limit, insert sanitized SVG, remove busy state, and collect normalized errors. Use a cancellation flag so stale debounce renders cannot overwrite the newest document.

The component must retain its forwarded external `ref`.

- [ ] **Step 4: Run preview tests**

Run: `npm test -- --run src/components/MarkdownPreview.test.tsx`

Expected: loading, success, error, and stale-render protection tests pass.

### Task 5: Gate PDF Export and Add Diagram Styling

**Files:**
- Modify: `src/App.test.tsx`
- Modify: `src/App.tsx`
- Modify: `src/components/Toolbar.tsx`
- Modify: `src/lib/pdf.ts`
- Modify: `src/styles.css`

- [ ] **Step 1: Add failing export-gating tests**

```ts
it("disables PDF while diagrams render", () => {
  render(<App initialMarkdown={'```mermaid\\nflowchart TD\\nA-->B\\n```'} />);

  expect(screen.getByRole("button", { name: /Download PDF/ })).toBeDisabled();
});
```

Use a controllable renderer mock through `MarkdownPreview` tests rather than a fake implementation buried in `App`.

- [ ] **Step 2: Run gating tests to verify failure**

Run: `npm test -- --run src/App.test.tsx`

Expected: download remains enabled while a diagram placeholder exists.

- [ ] **Step 3: Integrate readiness state**

In `App`, track `diagramStatus`. Disable Download PDF when `pending > 0` or `errors.length > 0`. Change the button label to `Rendering diagrams...` while pending.

In `pdf.ts`, reject export if the cloned preview still contains `.diagram-loading`, `.diagram-error`, or `[aria-busy="true"]`.

- [ ] **Step 4: Style diagram states**

Add `.diagram-block`, `.diagram-label`, `.diagram-viewport`, `.diagram-loading`, `.diagram-error`, and `.diagram-source` styles. SVG must be block-level, centered, responsive, and isolated from toolbar page CSS. Print CSS removes unnecessary error/loading affordances because unresolved states cannot export, avoids page splitting, and limits SVG width/height safely.

- [ ] **Step 5: Run app and print tests**

Run: `npm test -- --run src/App.test.tsx src/lib/pdf.test.ts`

Expected: diagram-aware export gating and clean SVG clone tests pass.

### Task 6: Document and Validate Browser-Local Diagrams

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Document syntax**

Add examples:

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

Explain that aliases `mmd` and `puml` are accepted and all rendering stays local.

- [ ] **Step 2: Document failures and PDF behavior**

State that renderer errors keep escaped source visible, disable PDF export, and need to be fixed in the editor. Explain that the PDF contains the sanitized SVG snapshot, not remote renderer output.

- [ ] **Step 3: Run full verification**

Run:

```powershell
npm test
npm run build
```

Expected: all tests pass and Vite emits a production build, including diagram and WASM assets.

- [ ] **Step 4: Manually verify**

Run the app, render one valid Mermaid diagram, one valid PlantUML sequence diagram, one invalid diagram, and one large SVG. Verify preview responsiveness, clear inline errors, disabled export while invalid, and generated print output with visible/selectable surrounding text.
