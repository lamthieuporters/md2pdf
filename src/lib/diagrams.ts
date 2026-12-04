import DOMPurify from "dompurify";
import plantUmlWasmUrl from "@plantuml/core/plantuml.wasm?url";
import vizGlobalUrl from "@plantuml/core/viz-global.js?url";
import type { DiagramKind } from "./markdown";

export type DiagramRenderers = {
  renderMermaid(source: string): Promise<string>;
  renderPlantUml(source: string): Promise<string>;
};

type PlantUmlModule =
  | typeof import("@plantuml/core/plantuml-wasm.js")
  | typeof import("@plantuml/core/plantuml.js");

type PlantUmlGlobals = typeof globalThis & {
  Viz?: unknown;
  PLANTUML_VIZ?: unknown;
};

let plantUmlPromise: Promise<PlantUmlModule> | null = null;
let vizScriptPromise: Promise<void> | null = null;
let mermaidFramePromise: Promise<HTMLIFrameElement> | null = null;
let mermaidRequestId = 0;

export const MERMAID_TEXT_LABEL_CONFIG = {
  htmlLabels: true,
} as const;

const browserRenderers: DiagramRenderers = {
  renderMermaid,
  renderPlantUml,
};

export function getPlantUmlWasmUrl(): string {
  return plantUmlWasmUrl;
}

export function fitMermaidSvgToContent(svg: SVGSVGElement): void {
  if (typeof svg.getBBox !== "function") {
    return;
  }

  const bounds = svg.getBBox();

  if (
    !Number.isFinite(bounds.x) ||
    !Number.isFinite(bounds.y) ||
    bounds.width <= 0 ||
    bounds.height <= 0
  ) {
    return;
  }

  const padding = Math.max(12, Math.min(bounds.width, bounds.height) * 0.04);
  svg.setAttribute(
    "viewBox",
    [
      bounds.x - padding,
      bounds.y - padding,
      bounds.width + padding * 2,
      bounds.height + padding * 2,
    ].join(" "),
  );
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
}

export function getWideDiagramMinWidth(contentWidth: number): number {
  return Math.max(880, Math.min(2_200, Math.round(contentWidth * 0.6)));
}

function getMermaidFrame(): Promise<HTMLIFrameElement> {
  mermaidFramePromise ??= new Promise<HTMLIFrameElement>((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.title = "Mermaid rendering surface";
    frame.setAttribute("aria-hidden", "true");
    frame.src = `${import.meta.env.BASE_URL}mermaid-renderer.html`;
    frame.style.position = "fixed";
    frame.style.left = "-20000px";
    frame.style.top = "0";
    frame.style.width = "1600px";
    frame.style.height = "1200px";
    frame.style.border = "0";
    frame.style.pointerEvents = "none";
    frame.onload = () => resolve(frame);
    frame.onerror = () =>
      reject(new Error("The isolated Mermaid renderer could not be loaded."));
    document.body.append(frame);
  });

  return mermaidFramePromise;
}

function loadVizGlobal(): Promise<void> {
  const plantUmlGlobals = globalThis as PlantUmlGlobals;

  if (plantUmlGlobals.Viz || plantUmlGlobals.PLANTUML_VIZ) {
    return Promise.resolve();
  }

  vizScriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = vizGlobalUrl;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("PlantUML layout engine could not be loaded."));
    document.head.append(script);
  });

  return vizScriptPromise;
}

async function getPlantUml(): Promise<PlantUmlModule> {
  plantUmlPromise ??= (async () => {
    await loadVizGlobal();

    const plantUmlGlobals = globalThis as PlantUmlGlobals;
    plantUmlGlobals.PLANTUML_VIZ =
      plantUmlGlobals.PLANTUML_VIZ ?? plantUmlGlobals.Viz;

    if (!plantUmlGlobals.PLANTUML_VIZ) {
      throw new Error("PlantUML layout engine was not initialized.");
    }

    const wasmModule = await import("@plantuml/core/plantuml-wasm.js");

    if (wasmModule.isWasmGCSupported()) {
      await wasmModule.ready({ wasm: getPlantUmlWasmUrl() });
      return wasmModule;
    }

    return import("@plantuml/core/plantuml.js");
  })();

  return plantUmlPromise;
}

async function renderMermaid(source: string): Promise<string> {
  const frame = await getMermaidFrame();
  const requestId = mermaidRequestId++;
  const rendererWindow = frame.contentWindow;

  if (!rendererWindow) {
    throw new Error("The isolated Mermaid renderer is unavailable.");
  }

  return new Promise<string>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      window.removeEventListener("message", handleMessage);
      reject(new Error("Mermaid rendering timed out."));
    }, 30_000);

    function handleMessage(
      event: MessageEvent<
        | { type: "paperdown:mermaid-result"; requestId: number; svg: string }
        | { type: "paperdown:mermaid-error"; requestId: number; message: string }
      >,
    ) {
      if (event.source !== rendererWindow || event.data?.requestId !== requestId) {
        return;
      }

      window.clearTimeout(timeout);
      window.removeEventListener("message", handleMessage);

      if (event.data.type === "paperdown:mermaid-result") {
        resolve(event.data.svg);
      } else {
        reject(new Error(event.data.message));
      }
    }

    window.addEventListener("message", handleMessage);
    rendererWindow.postMessage(
      {
        type: "paperdown:render-mermaid",
        requestId,
        source,
      },
      "*",
    );
  });
}

async function renderPlantUml(source: string): Promise<string> {
  const plantUml = await getPlantUml();

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error("PlantUML rendering timed out."));
      }
    }, 20_000);

    plantUml.renderToString(
      source.split(/\r?\n/),
      (svg) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve(svg);
        }
      },
      (message) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          reject(new Error(message));
        }
      },
    );
  });
}

function sanitizeSvg(svg: string, kind: DiagramKind): string {
  const sourceDocument = new DOMParser().parseFromString(
    svg,
    "image/svg+xml",
  ).documentElement;
  const foreignObjects = Array.from(
    sourceDocument.querySelectorAll("foreignObject"),
  ).map((element, index) => {
    const marker = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "g",
    );
    marker.setAttribute("data-paperdown-label", String(index));
    element.replaceWith(marker);

    return {
      element,
      innerHtml: DOMPurify.sanitize(element.innerHTML, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ["script"],
      }),
    };
  });
  const sanitized = DOMPurify.sanitize(sourceDocument.outerHTML, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ["script", "foreignObject"],
    ADD_ATTR: ["data-paperdown-label"],
  });
  const container = document.createElement("div");
  container.innerHTML = sanitized;
  const element = container.querySelector("svg");

  if (!element) {
    throw new Error("The renderer returned no SVG content.");
  }

  element.removeAttribute("width");
  element.removeAttribute("height");
  element.setAttribute("aria-hidden", "true");

  element
    .querySelectorAll<SVGGElement>("[data-paperdown-label]")
    .forEach((marker) => {
      const labelIndex = Number(marker.dataset.paperdownLabel);
      const label = foreignObjects[labelIndex];

      if (!label) {
        return;
      }

      const foreignObject = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "foreignObject",
      );
      for (const attribute of ["x", "y", "width", "height", "transform"]) {
        const value = label.element.getAttribute(attribute);
        if (value !== null && !/javascript:|url\s*\(/i.test(value)) {
          foreignObject.setAttribute(attribute, value);
        }
      }

      foreignObject.innerHTML = label.innerHtml;
      marker.replaceWith(foreignObject);
    });

  if (kind === "mermaid") {
    normalizeMermaidLayout(element);
  }

  return element.outerHTML;
}

function normalizeMermaidLayout(svg: SVGSVGElement): void {
  const viewBox = svg.getAttribute("viewBox")?.trim().split(/\s+/).map(Number);

  if (
    !viewBox ||
    viewBox.length !== 4 ||
    viewBox.some((value) => !Number.isFinite(value)) ||
    (viewBox[2] ?? 0) < 1_500
  ) {
    return;
  }

  svg.querySelectorAll<SVGGElement>(".node, .edgeLabel, .cluster").forEach((group) => {
    const transform = group.getAttribute("transform");
    const match = transform?.match(
      /^translate\(\s*(-?(?:\d+\.?\d*|\.\d+))[\s,]+(-?(?:\d+\.?\d*|\.\d+))\s*\)$/,
    );

    if (match) {
      group.setAttribute(
        "transform",
        `translate(${Number(match[1]) / 10}, ${Number(match[2]) / 10})`,
      );
    }
  });

  svg.querySelectorAll<SVGGElement>(".edgePaths, .clusters").forEach((group) => {
    const currentTransform = group.getAttribute("transform");
    group.setAttribute(
      "transform",
      currentTransform ? `${currentTransform} scale(0.1)` : "scale(0.1)",
    );
  });

  svg.querySelectorAll<SVGPathElement>(".edgePaths path").forEach((path) => {
    path.setAttribute("vector-effect", "non-scaling-stroke");
  });

  svg.setAttribute("viewBox", viewBox.map((value) => value / 10).join(" "));
}

export async function renderDiagram(
  kind: DiagramKind,
  source: string,
  renderers: DiagramRenderers = browserRenderers,
): Promise<string> {
  const label = kind === "mermaid" ? "Mermaid" : "PlantUML";

  try {
    const svg =
      kind === "mermaid"
        ? await renderers.renderMermaid(source)
        : await renderers.renderPlantUml(source);

    return sanitizeSvg(svg, kind);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown renderer error.";
    throw new Error(`Could not render ${label}: ${message}`);
  }
}
