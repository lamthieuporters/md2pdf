import { useEffect, useRef, useState } from "react";
import { MarkdownEditor } from "./components/MarkdownEditor";
import {
  MarkdownPreview,
  type DiagramStatus,
} from "./components/MarkdownPreview";
import { Toolbar } from "./components/Toolbar";
import { markdownToHtml } from "./lib/markdown";
import { downloadPdf } from "./lib/pdf";

const INITIAL_MARKDOWN = `# Product Architecture Brief

A focused starting document for engineering teams.

## Overview

MD2PDF - DevSpec turns your Markdown into a polished, print-ready technical document. Everything stays in your browser.

> Keep the important decisions close to the document, not hidden in another tool.

### What is included

- Real-time Markdown preview
- Safe HTML rendering with sanitization
- A4 print styling for PDF export
- Selectable text in the finished PDF

### Delivery checklist

1. Draft the document
2. Review the preview
3. Choose **Download PDF**
4. Select **Save as PDF**

| Area | Status | Owner |
| --- | --- | --- |
| Architecture | Ready | Platform |
| Security | Review | AppSec |
| Rollout | Planned | Product |

\`\`\`ts
const documentStatus = {
  format: "A4",
  browserOnly: true,
  printable: true,
};
\`\`\`

Learn more from the [Markdown Guide](https://www.markdownguide.org/).

---

Made for clear thinking and clean handoffs.`;

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function App() {
  const [markdown, setMarkdown] = useState(INITIAL_MARKDOWN);
  const [renderedHtml, setRenderedHtml] = useState(() =>
    markdownToHtml(INITIAL_MARKDOWN),
  );
  const [isUpdating, setIsUpdating] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [diagramStatus, setDiagramStatus] = useState<DiagramStatus>({
    pending: 0,
    errors: [],
  });
  const [actionError, setActionError] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const previewRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setIsUpdating(true);
    const timeout = window.setTimeout(() => {
      try {
        setRenderedHtml(markdownToHtml(markdown));
        setRenderError(null);
      } catch (error) {
        setRenderError(
          getErrorMessage(error, "Could not render this Markdown document."),
        );
      } finally {
        setIsUpdating(false);
      }
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [markdown]);

  async function handlePaste() {
    setActionError(null);

    try {
      if (!navigator.clipboard?.readText) {
        throw new Error(
          "Clipboard access is unavailable here. Paste directly into the editor with Ctrl+V or Command+V.",
        );
      }

      setMarkdown(await navigator.clipboard.readText());
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setActionError(
          "Clipboard access was denied. Allow clipboard permission or paste directly into the editor.",
        );
        return;
      }

      setActionError(
        getErrorMessage(error, "The clipboard could not be read. Paste directly into the editor."),
      );
    }
  }

  function handleClear() {
    setMarkdown("");
    setActionError(null);
  }

  async function handleDownload() {
    setActionError(null);

    if (diagramStatus.pending > 0 || diagramStatus.errors.length > 0) {
      setActionError(
        diagramStatus.pending > 0
          ? "Wait for all diagrams to finish rendering before exporting."
          : "Fix diagram errors in the Markdown source before exporting.",
      );
      return;
    }

    if (!previewRef.current) {
      setActionError("The preview is not ready yet. Try again in a moment.");
      return;
    }

    setIsPrinting(true);
    try {
      await downloadPdf(previewRef.current);
    } catch (error) {
      setActionError(
        getErrorMessage(error, "The PDF print workflow could not be opened."),
      );
    } finally {
      setIsPrinting(false);
    }
  }

  const visibleError = actionError ?? renderError;

  return (
    <div className="app-shell">
      <Toolbar
        isPrinting={isPrinting}
        isRenderingDiagrams={diagramStatus.pending > 0}
        hasDiagramErrors={diagramStatus.errors.length > 0}
        onPaste={handlePaste}
        onClear={handleClear}
        onDownload={handleDownload}
      />

      {visibleError ? (
        <div className="status-banner" role="alert">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 9v4m0 4h.01M10.3 4.9 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.9a2 2 0 0 0-3.4 0Z" />
          </svg>
          <span>{visibleError}</span>
        </div>
      ) : null}

      <main className="workspace">
        <MarkdownEditor value={markdown} onChange={setMarkdown} />
        <MarkdownPreview
          ref={previewRef}
          html={renderedHtml}
          isUpdating={isUpdating}
          onDiagramStatusChange={setDiagramStatus}
        />
      </main>
    </div>
  );
}
