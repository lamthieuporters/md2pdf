# Paperdown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a polished browser-only Markdown editor, live A4 preview, and selectable-text PDF workflow with React, Vite, and strict TypeScript.

**Architecture:** A controlled Markdown editor feeds a 300 ms debounced, marked-plus-DOMPurify rendering pipeline. The print helper uses the browser print engine with A4 `@page` CSS so only the sanitized preview is printed.

**Tech Stack:** React 19, Vite, TypeScript strict, marked, DOMPurify, Vitest, Testing Library, jsdom, CSS.

---

## Planned File Map

- `package.json`: dependencies and build/test scripts.
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`: strict TypeScript configuration.
- `vite.config.ts`: React and Vitest configuration.
- `index.html`, `src/main.tsx`: browser entry point.
- `src/App.tsx`: application state and workflows.
- `src/components/Toolbar.tsx`: top-bar controls.
- `src/components/MarkdownEditor.tsx`: controlled editor.
- `src/components/MarkdownPreview.tsx`: sanitized document surface.
- `src/lib/markdown.ts`: parse and sanitize Markdown.
- `src/lib/pdf.ts`: prepare and open browser printing.
- `src/lib/markdown.test.ts`: Markdown security tests.
- `src/lib/pdf.test.ts`: print workflow tests.
- `src/App.test.tsx`: user workflow tests.
- `src/styles.css`: application, responsive, document, and print styling.
- `src/setupTests.ts`: Testing Library setup.
- `README.md`: installation, use, behavior, and future improvements.

### Task 1: Scaffold the Vite Project and Test Runner

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.app.json`
- Create: `tsconfig.node.json`
- Create: `vite.config.ts`
- Create: `index.html`
- Create: `src/vite-env.d.ts`
- Create: `src/main.tsx`
- Create: `src/setupTests.ts`

- [ ] **Step 1: Create package and compiler configuration**

Use these package scripts:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest run"
  }
}
```

Install `react`, `react-dom`, `marked`, and `dompurify` as runtime dependencies. Install `vite`, `typescript`, `@vitejs/plugin-react`, `@types/react`, `@types/react-dom`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, and `@testing-library/user-event` as development dependencies.

The app TypeScript configuration must enable:

```json
{
  "compilerOptions": {
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true,
    "jsx": "react-jsx"
  }
}
```

- [ ] **Step 2: Configure Vitest**

```ts
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: "./src/setupTests.ts",
    css: true,
  },
});
```

The setup file imports `@testing-library/jest-dom/vitest`.

- [ ] **Step 3: Create the browser entry point**

`index.html` contains a root element and loads `/src/main.tsx`. The React entry renders `App` inside `StrictMode`.

- [ ] **Step 4: Install and verify**

Run:

```powershell
npm install
npm run build
```

Expected before application files are added: a clean dependency install and a placeholder-free build once `App.tsx` exists. Do not proceed if strict TypeScript configuration fails.

### Task 2: Implement Markdown Parsing and Sanitization

**Files:**
- Create: `src/lib/markdown.test.ts`
- Create: `src/lib/markdown.ts`

- [ ] **Step 1: Write failing Markdown tests**

```ts
import { describe, expect, it } from "vitest";
import { markdownToHtml } from "./markdown";

describe("markdownToHtml", () => {
  it("renders the required Markdown constructs", () => {
    const html = markdownToHtml(
      "# Title\n\n**bold** *italic* ~~strike~~\n\n- item\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n```ts\nconst n = 1;\n```",
    );

    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<del>strike</del>");
    expect(html).toContain("<table>");
    expect(html).toContain("<pre><code");
  });

  it("removes scripts and executable attributes", () => {
    const html = markdownToHtml(
      '<script>alert(1)</script><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">bad</a>',
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- --run src/lib/markdown.test.ts`

Expected: FAIL because `./markdown` does not exist.

- [ ] **Step 3: Implement `markdownToHtml`**

```ts
import DOMPurify from "dompurify";
import { marked } from "marked";

marked.setOptions({
  gfm: true,
  breaks: false,
});

export function markdownToHtml(markdown: string): string {
  const parsed = marked.parse(markdown, { async: false });

  return DOMPurify.sanitize(parsed, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target", "rel"],
  });
}
```

If DOMPurify permits no useful output after sanitization, return its sanitized result rather than original Markdown. Do not return HTML on parse failure; throw an `Error` with a concise message that `App` can display.

- [ ] **Step 4: Run tests**

Run: `npm test -- --run src/lib/markdown.test.ts`

Expected: 2 tests pass.

### Task 3: Implement Browser Print Preparation

**Files:**
- Create: `src/lib/pdf.test.ts`
- Create: `src/lib/pdf.ts`

- [ ] **Step 1: Write failing print tests**

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadPdf } from "./pdf";

afterEach(() => {
  document.body.className = "";
  document.title = "";
  vi.restoreAllMocks();
});

describe("downloadPdf", () => {
  it("sets the suggested filename, prints, and restores title", async () => {
    document.title = "Paperdown";
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);

    await downloadPdf(document.createElement("div"));

    expect(print).toHaveBeenCalledOnce();
    expect(document.title).toBe("Paperdown");
    expect(document.body.classList.contains("is-printing")).toBe(false);
  });

  it("rejects after an image load timeout", async () => {
    vi.useFakeTimers();
    const container = document.createElement("div");
    container.innerHTML = '<img src="never-loads.png">';
    const promise = downloadPdf(container, 50);

    await vi.advanceTimersByTimeAsync(51);
    await expect(promise).rejects.toThrow("Images could not be loaded");
    vi.useRealTimers();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- --run src/lib/pdf.test.ts`

Expected: FAIL because `./pdf` does not exist.

- [ ] **Step 3: Implement print preparation**

```ts
export async function downloadPdf(
  preview: HTMLElement,
  imageTimeoutMs = 8_000,
): Promise<void> {
  const previousTitle = document.title;
  document.title = "markdown-document";
  document.body.classList.add("is-printing");

  try {
    await waitForImages(preview, imageTimeoutMs);
    window.print();
  } finally {
    document.body.classList.remove("is-printing");
    document.title = previousTitle;
  }
}
```

`waitForImages` resolves already-complete images immediately, waits on `load`/`error`, and rejects after the timeout. Treat an image load error as a clear failure rather than opening a print dialog with missing content.

- [ ] **Step 4: Run tests**

Run: `npm test -- --run src/lib/pdf.test.ts`

Expected: 2 tests pass.

### Task 4: Build UI Components

**Files:**
- Create: `src/components/Toolbar.tsx`
- Create: `src/components/MarkdownEditor.tsx`
- Create: `src/components/MarkdownPreview.tsx`

- [ ] **Step 1: Create `Toolbar`**

Define:

```ts
type ToolbarProps = {
  isPrinting: boolean;
  onPaste: () => void;
  onClear: () => void;
  onDownload: () => void;
};
```

Render the Paperdown brand, a short “Private, in your browser” label, clipboard/clear buttons, and a primary Download PDF button. Use `aria-label` for icon-only details and disable download while printing.

- [ ] **Step 2: Create `MarkdownEditor`**

```ts
type MarkdownEditorProps = {
  value: string;
  onChange: (value: string) => void;
};
```

Render a semantic label, character count, and controlled textarea. Forward real user input without trimming it. Use the placeholder only to teach that direct paste and typing are supported.

- [ ] **Step 3: Create `MarkdownPreview`**

Use `forwardRef<HTMLDivElement, MarkdownPreviewProps>`. Render:

```tsx
<section className="preview-panel" aria-label="Markdown preview">
  <div className="panel-heading">...</div>
  <div className="preview-stage">
    <article
      ref={ref}
      className="document-preview"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  </div>
</section>
```

Display an empty-state document when sanitized HTML is empty. Never render raw Markdown.

- [ ] **Step 4: Type-check**

Run: `npm run build`

Expected: PASS. Fix component prop or ref typing errors before moving on.

### Task 5: Wire Application State, Debounce, Clipboard, and Errors

**Files:**
- Create: `src/App.test.tsx`
- Create: `src/App.tsx`

- [ ] **Step 1: Write failing workflow tests**

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("./lib/pdf", () => ({
  downloadPdf: vi.fn().mockResolvedValue(undefined),
}));

describe("App", () => {
  beforeEach(() => {
    vi.stubGlobal("navigator", {
      clipboard: { readText: vi.fn().mockResolvedValue("# Pasted") },
    });
  });

  it("renders debounced Markdown", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText("Markdown source"), "# Hello");
    expect(screen.queryByRole("heading", { name: "Hello" })).not.toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Hello" }, { timeout: 700 }),
    ).toBeInTheDocument();
  });

  it("pastes from clipboard and clears the document", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Paste from clipboard" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Markdown source")).toHaveValue("# Pasted"),
    );
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Markdown source")).toHaveValue("");
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm test -- --run src/App.test.tsx`

Expected: FAIL because `App` and its workflows do not exist yet.

- [ ] **Step 3: Implement `App`**

Create `markdown` as immediate editor state, and `renderedHtml` plus `renderError` as debounced derived state. Use an effect:

```ts
useEffect(() => {
  const timeout = window.setTimeout(() => {
    try {
      setRenderedHtml(markdownToHtml(markdown));
      setRenderError(null);
    } catch (error) {
      setRenderError(error instanceof Error ? error.message : "Could not render Markdown.");
    }
  }, 300);

  return () => window.clearTimeout(timeout);
}, [markdown]);
```

Clipboard handling must check `navigator.clipboard?.readText`, catch permission/API errors, and set a visible error. Print handling must verify the preview ref exists, set `isPrinting`, call `downloadPdf`, restore loading state in `finally`, and distinguish print errors from parse errors.

- [ ] **Step 4: Run workflow tests**

Run: `npm test -- --run src/App.test.tsx`

Expected: all workflow tests pass.

### Task 6: Add Responsive and A4 Print Styling

**Files:**
- Create: `src/styles.css`

- [ ] **Step 1: Style the full workspace**

Implement the indigo/teal visual system, 72px desktop toolbar, a full-height 2-column grid at `minmax(0, 1fr)` twice, panel borders, accessible focus rings, and a responsive breakpoint below 900px that stacks the editor and preview.

- [ ] **Step 2: Style all required Markdown constructs**

Add rules for headings H1-H6, paragraphs, ordered/unordered lists, nested lists, tables, inline code, pre/code, blockquotes, links, images, horizontal rules, and selection. Preserve white space in code and wrap long words/links in print.

- [ ] **Step 3: Add print CSS**

```css
@page {
  size: A4 portrait;
  margin: 10mm;
}

@media print {
  body {
    background: #fff;
  }

  body > #root,
  .app-shell,
  .workspace,
  .preview-panel,
  .preview-stage {
    display: block;
    height: auto;
    min-height: 0;
  }

  .app-toolbar,
  .editor-panel,
  .preview-panel > .panel-heading,
  .status-banner {
    display: none !important;
  }

  .document-preview {
    width: auto;
    max-width: none;
    min-height: 0;
    padding: 0;
    box-shadow: none;
  }

  h1,
  h2,
  h3,
  h4,
  pre,
  table,
  blockquote,
  img {
    break-inside: avoid;
    page-break-inside: avoid;
  }
}
```

Add `break-after: avoid-page` to headings and `orphans: 3; widows: 3` to paragraphs. Use print-color-adjust where supported.

- [ ] **Step 4: Validate build**

Run: `npm run build`

Expected: Vite creates `dist` with no TypeScript or CSS build failure.

### Task 7: Document and Validate the Finished App

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write local setup instructions**

Include:

```powershell
npm install
npm run dev
```

Document production verification:

```powershell
npm test
npm run build
npm run preview
```

- [ ] **Step 2: Document PDF behavior**

Explain that browser print opens a system dialog, produces selectable text and links, and requires choosing “Save as PDF”. State that external image hosts must allow browser access and CORS, and that the suggested name is `markdown-document`.

- [ ] **Step 3: List next improvements**

Document Markdown templates, dark mode, automatic TOC, page numbers, metadata attributes, section numbering, and optional Puppeteer backend export. Keep all as future work, not disabled code in v1.

- [ ] **Step 4: Run final validation**

Run:

```powershell
npm test
npm run build
```

Expected: all tests pass and Vite reports a successful production build.

- [ ] **Step 5: Manually verify in a browser**

Start `npm run dev`, paste representative Markdown, confirm the 300 ms update, confirm paste and clear behavior, resize below 900px, open Download PDF, select “Save as PDF”, and confirm headings, tables, code, images, and selectable text render correctly.
