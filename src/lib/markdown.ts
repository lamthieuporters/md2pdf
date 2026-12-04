import DOMPurify from "dompurify";
import { marked } from "marked";

export type DiagramKind = "mermaid" | "plantuml";

marked.setOptions({
  gfm: true,
  breaks: false,
});

marked.use({
  renderer: {
    code(token) {
      const kind = normalizeDiagramKind(token.lang?.split(/\s/, 1)[0] ?? "");

      if (!kind) {
        return false;
      }

      return `<figure class="diagram-block diagram-loading" data-diagram-kind="${kind}" data-diagram-source="${encodeDiagramSource(token.text)}" aria-busy="true"><div class="diagram-placeholder">Rendering ${kind}…</div></figure>`;
    },
  },
});

function normalizeDiagramKind(language: string): DiagramKind | null {
  const normalized = language.toLowerCase();

  if (normalized === "mermaid" || normalized === "mmd") {
    return "mermaid";
  }

  if (normalized === "plantuml" || normalized === "puml") {
    return "plantuml";
  }

  return null;
}

function encodeDiagramSource(source: string): string {
  return encodeURIComponent(source);
}

export function decodeDiagramSource(encoded: string): string {
  try {
    return decodeURIComponent(encoded);
  } catch {
    throw new Error("Diagram source could not be decoded.");
  }
}

export function markdownToHtml(markdown: string): string {
  try {
    const parsed = marked.parse(markdown, { async: false });
    const sanitized = DOMPurify.sanitize(parsed, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ["target", "rel"],
    });
    const container = document.createElement("div");
    container.innerHTML = sanitized;

    container.querySelectorAll("pre > code").forEach((code) => {
      const language = Array.from(code.classList)
        .find((name) => name.startsWith("language-"))
        ?.slice("language-".length)
        .match(/^[a-z0-9_+-]+$/i)?.[0];

      code.parentElement?.setAttribute("data-language", language ?? "text");
    });

    return container.innerHTML;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown parser error.";
    throw new Error(`Could not render Markdown: ${reason}`);
  }
}
