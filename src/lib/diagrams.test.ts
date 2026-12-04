import { describe, expect, it, vi } from "vitest";
import {
  fitMermaidSvgToContent,
  getWideDiagramMinWidth,
  getPlantUmlWasmUrl,
  MERMAID_TEXT_LABEL_CONFIG,
  renderDiagram,
} from "./diagrams";

describe("diagram renderer dependencies", () => {
  it("provides a Vite-managed PlantUML WASM asset URL", () => {
    expect(getPlantUmlWasmUrl()).toContain("plantuml.wasm");
  });

  it("loads browser-local renderer entry points", async () => {
    const mermaidModule = await import("mermaid");
    const plantUmlModule = await import("@plantuml/core/plantuml-wasm.js");

    expect(mermaidModule.default).toBeDefined();
    expect(typeof plantUmlModule.renderToString).toBe("function");
    expect(typeof plantUmlModule.isWasmGCSupported).toBe("function");
  });

  it.each([
    ["mermaid", "renderMermaid"],
    ["plantuml", "renderPlantUml"],
  ] as const)("dispatches %s through the expected renderer", async (kind, functionName) => {
    const svg = '<svg><text>Safe</text><script>alert("xss")</script></svg>';
    const renderers = {
      renderMermaid: vi.fn().mockResolvedValue(svg),
      renderPlantUml: vi.fn().mockResolvedValue(svg),
    };

    const result = await renderDiagram(kind, "source", renderers);

    expect(renderers[functionName]).toHaveBeenCalledWith("source");
    expect(result).toContain("<svg");
    expect(result).toContain("<text>Safe</text>");
    expect(result).not.toContain("<script");
  });

  it("normalizes renderer failures", async () => {
    const renderers = {
      renderMermaid: vi.fn().mockRejectedValue(new Error("bad syntax")),
      renderPlantUml: vi.fn(),
    };

    await expect(renderDiagram("mermaid", "invalid", renderers)).rejects.toThrow(
      "Could not render Mermaid: bad syntax",
    );
  });

  it("renders Mermaid labels with native HTML sizing for CJK text", () => {
    expect(MERMAID_TEXT_LABEL_CONFIG.htmlLabels).toBe(true);
  });

  it("preserves sanitized Mermaid foreignObject labels", async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div xmlns="http://www.w3.org/1999/xhtml"><span>Decision</span><script>alert(1)</script></div></foreignObject></svg>';
    const renderers = {
      renderMermaid: vi.fn().mockResolvedValue(svg),
      renderPlantUml: vi.fn(),
    };

    const result = await renderDiagram("mermaid", "source", renderers);

    expect(result).toContain("<foreignObject");
    expect(result).toContain("Decision");
    expect(result).not.toContain("<script");
  });

  it("normalizes only Mermaid layout coordinates", async () => {
    const svg =
      '<svg viewBox="-100 -100 2000 5000"><g class="root"><path d="M0 0"/></g></svg>';
    const renderers = {
      renderMermaid: vi.fn().mockResolvedValue(svg),
      renderPlantUml: vi.fn(),
    };

    const result = await renderDiagram("mermaid", "source", renderers);
    const document = new DOMParser().parseFromString(result, "image/svg+xml");

    expect(document.documentElement.getAttribute("viewBox")).toBe("-10 -10 200 500");
  });

  it("preserves Mermaid node dimensions while shrinking layout positions", async () => {
    const svg =
      '<svg viewBox="-100 -100 2000 5000"><g class="edgePaths"><path d="M1000 1000"/></g><g class="node" transform="translate(1000, 2000)"><rect width="120" height="40"/></g></svg>';
    const renderers = {
      renderMermaid: vi.fn().mockResolvedValue(svg),
      renderPlantUml: vi.fn(),
    };

    const result = await renderDiagram("mermaid", "source", renderers);
    const document = new DOMParser().parseFromString(result, "image/svg+xml");

    expect(document.querySelector(".edgePaths")?.getAttribute("transform")).toBe(
      "scale(0.1)",
    );
    expect(document.querySelector(".node")?.getAttribute("transform")).toBe(
      "translate(100, 200)",
    );
    expect(document.querySelector("rect")?.getAttribute("width")).toBe("120");
  });

  it("does not normalize PlantUML coordinate systems", async () => {
    const svg =
      '<svg viewBox="-100 -100 2000 5000"><g class="root"><path d="M0 0"/></g></svg>';
    const renderers = {
      renderMermaid: vi.fn(),
      renderPlantUml: vi.fn().mockResolvedValue(svg),
    };

    const result = await renderDiagram("plantuml", "source", renderers);
    expect(result).toContain('viewBox="-100 -100 2000 5000"');
  });

  it("centers Mermaid SVG around its rendered content bounds", () => {
    const container = document.createElement("div");
    container.innerHTML =
      '<svg viewBox="0 0 100 100"><g class="content"></g></svg>';
    const svg = container.querySelector("svg")!;
    Object.defineProperty(svg, "getBBox", {
      value: () => ({
        x: -120,
        y: -40,
        width: 420,
        height: 280,
      }),
    });
    fitMermaidSvgToContent(svg);

    expect(svg.getAttribute("viewBox")).toBe("-132 -52 444 304");
    expect(svg.getAttribute("preserveAspectRatio")).toBe("xMidYMid meet");
  });

  it("keeps wide sequence diagrams readable with bounded horizontal space", () => {
    expect(getWideDiagramMinWidth(2_738)).toBe(1_643);
    expect(getWideDiagramMinWidth(10_000)).toBe(2_200);
  });
});
