import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MarkdownPreview } from "./MarkdownPreview";

function createDiagramPlaceholder(
  kind: "mermaid" | "plantuml",
  source: string,
): string {
  return `<figure class="diagram-block diagram-loading" data-diagram-kind="${kind}" data-diagram-source="${encodeURIComponent(source)}" aria-busy="true"><div class="diagram-placeholder">Rendering ${kind}…</div></figure>`;
}

describe("MarkdownPreview diagrams", () => {
  it("replaces a diagram placeholder with rendered SVG", async () => {
    const renderDiagramSvg = vi
      .fn()
      .mockResolvedValue("<svg><text>Rendered diagram</text></svg>");

    render(
      <MarkdownPreview
        html={createDiagramPlaceholder("mermaid", "flowchart TD\nA-->B")}
        isUpdating={false}
        renderDiagramSvg={renderDiagramSvg}
      />,
    );

    expect(await screen.findByText("Rendered diagram")).toBeInTheDocument();
    expect(document.querySelector('[aria-busy="true"]')).not.toBeInTheDocument();
    expect(document.querySelector(".diagram-label")).toHaveTextContent("MERMAID");
  });

  it("keeps escaped source visible when rendering fails", async () => {
    const renderDiagramSvg = vi
      .fn()
      .mockRejectedValue(new Error("Could not render Mermaid: bad syntax"));

    render(
      <MarkdownPreview
        html={createDiagramPlaceholder("mermaid", "<script>invalid</script>")}
        isUpdating={false}
        renderDiagramSvg={renderDiagramSvg}
      />,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("bad syntax");
    expect(screen.getByText("<script>invalid</script>")).toBeInTheDocument();
    expect(document.querySelector(".diagram-error")).toBeInTheDocument();
  });

  it("reports pending and completed diagram status", async () => {
    let resolveRender: ((svg: string) => void) | undefined;
    const renderDiagramSvg = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveRender = resolve;
        }),
    );
    const onDiagramStatusChange = vi.fn();

    render(
      <MarkdownPreview
        html={createDiagramPlaceholder("plantuml", "@startuml\n@enduml")}
        isUpdating={false}
        renderDiagramSvg={renderDiagramSvg}
        onDiagramStatusChange={onDiagramStatusChange}
      />,
    );

    expect(onDiagramStatusChange).toHaveBeenCalledWith({ pending: 1, errors: [] });
    resolveRender?.("<svg><text>PlantUML</text></svg>");
    expect(await screen.findByText("PlantUML")).toBeInTheDocument();
    expect(onDiagramStatusChange).toHaveBeenLastCalledWith({ pending: 0, errors: [] });
  });
});
