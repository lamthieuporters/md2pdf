import mermaid from "mermaid";

type MermaidRenderRequest = {
  type: "paperdown:render-mermaid";
  requestId: number;
  source: string;
};

let requestCounter = 0;

mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: "neutral",
  htmlLabels: true,
  fontFamily: '"Segoe UI", Arial, sans-serif',
  flowchart: {
    htmlLabels: true,
    nodeSpacing: 80,
    rankSpacing: 80,
    useMaxWidth: false,
  },
});

window.addEventListener("message", async (event: MessageEvent<MermaidRenderRequest>) => {
  if (event.source !== window.parent || event.data?.type !== "paperdown:render-mermaid") {
    return;
  }

  const { requestId, source } = event.data;

  try {
    const id = `paperdown-isolated-mermaid-${requestCounter++}`;
    const { svg } = await mermaid.render(id, source);
    window.parent.postMessage(
      {
        type: "paperdown:mermaid-result",
        requestId,
        svg,
      },
      "*",
    );
  } catch (error) {
    window.parent.postMessage(
      {
        type: "paperdown:mermaid-error",
        requestId,
        message: error instanceof Error ? error.message : "Mermaid rendering failed.",
      },
      "*",
    );
  }
});
