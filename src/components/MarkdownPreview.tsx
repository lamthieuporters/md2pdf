import { forwardRef, useEffect, useRef } from "react";
import {
  fitMermaidSvgToContent,
  getWideDiagramMinWidth,
  renderDiagram,
} from "../lib/diagrams";
import { decodeDiagramSource, type DiagramKind } from "../lib/markdown";

export type DiagramStatus = {
  pending: number;
  errors: string[];
};

type MarkdownPreviewProps = {
  html: string;
  isUpdating: boolean;
  renderDiagramSvg?: (kind: DiagramKind, source: string) => Promise<string>;
  onDiagramStatusChange?: (status: DiagramStatus) => void;
};

export const MarkdownPreview = forwardRef<HTMLElement, MarkdownPreviewProps>(
  function MarkdownPreview(
    {
      html,
      isUpdating,
      renderDiagramSvg = renderDiagram,
      onDiagramStatusChange,
    },
    forwardedRef,
  ) {
    const articleRef = useRef<HTMLElement>(null);

    useEffect(() => {
      const article = articleRef.current;

      if (!article) {
        return;
      }

      const diagramBlocks = Array.from(
        article.querySelectorAll<HTMLElement>(
          ".diagram-block[data-diagram-kind][data-diagram-source]",
        ),
      );
      const pending = { current: diagramBlocks.length };
      const errors: string[] = [];
      let cancelled = false;

      onDiagramStatusChange?.({ pending: pending.current, errors: [] });

      async function processDiagrams() {
        for (const figure of diagramBlocks) {
          const kind = figure.dataset.diagramKind;
          const encodedSource = figure.dataset.diagramSource;

          if ((kind !== "mermaid" && kind !== "plantuml") || !encodedSource) {
            continue;
          }

          try {
            const source = decodeDiagramSource(encodedSource);
            const svg = await renderDiagramSvg(kind, source);

            if (cancelled) {
              return;
            }

            const label = document.createElement("div");
            label.className = "diagram-label";
            label.textContent = kind.toUpperCase();

            const viewport = document.createElement("div");
            viewport.className = "diagram-viewport";
            viewport.innerHTML = svg;

            figure.replaceChildren(label, viewport);
            figure.classList.remove("diagram-loading");
            figure.classList.add("diagram-rendered");
            figure.removeAttribute("aria-busy");

            if (kind === "mermaid") {
              window.requestAnimationFrame(() => {
                const renderedSvg = viewport.querySelector("svg");
                if (renderedSvg) {
                  fitMermaidSvgToContent(renderedSvg);
                  const viewBox = renderedSvg.viewBox.baseVal;
                  if (
                    viewBox.width / Math.max(viewBox.height, 1) > 1.6 ||
                    renderedSvg.querySelectorAll(".actor").length >= 12
                  ) {
                    figure.classList.add("diagram-wide");
                    renderedSvg.style.minWidth =
                      `${getWideDiagramMinWidth(viewBox.width)}px`;
                  }
                }
              });
            }
          } catch (error) {
            if (cancelled) {
              return;
            }

            const source = safeDecodeDiagramSource(encodedSource);
            const message =
              error instanceof Error ? error.message : "The diagram could not be rendered.";
            const alert = document.createElement("div");
            alert.className = "diagram-error-message";
            alert.setAttribute("role", "alert");
            alert.textContent = message;

            const code = document.createElement("pre");
            code.className = "diagram-source";
            code.textContent = source;

            figure.replaceChildren(alert, code);
            figure.classList.remove("diagram-loading");
            figure.classList.add("diagram-error");
            figure.removeAttribute("aria-busy");
            errors.push(message);
          } finally {
            if (!cancelled) {
              pending.current -= 1;
              onDiagramStatusChange?.({
                pending: pending.current,
                errors: [...errors],
              });
            }
          }
        }
      }

      void processDiagrams();

      return () => {
        cancelled = true;
      };
    }, [html, onDiagramStatusChange, renderDiagramSvg]);

    function setArticleRef(element: HTMLElement | null) {
      articleRef.current = element;

      if (typeof forwardedRef === "function") {
        forwardedRef(element);
      } else if (forwardedRef) {
        forwardedRef.current = element;
      }
    }

    return (
      <section className="preview-panel" aria-label="Markdown preview">
        <div className="panel-heading">
          <div>
            <span className="panel-kicker">Document</span>
            <h2>Live preview</h2>
          </div>
          <span className="preview-status">
            <span className={isUpdating ? "status-pulse is-updating" : "status-pulse"} />
            {isUpdating ? "Updating..." : "A4 preview"}
          </span>
        </div>

        <div className="preview-stage">
          {html ? (
            <article
              ref={setArticleRef}
              className="document-preview"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <article
              ref={setArticleRef}
              className="document-preview document-empty"
            >
              <div className="empty-mark" aria-hidden="true">
                P
              </div>
              <h1>Your document starts here</h1>
              <p>Write or paste Markdown in the source panel to build a print-ready page.</p>
            </article>
          )}
        </div>
      </section>
    );
  },
);

function safeDecodeDiagramSource(encoded: string): string {
  try {
    return decodeDiagramSource(encoded);
  } catch {
    return encoded;
  }
}
