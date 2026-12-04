import { describe, expect, it } from "vitest";
import { decodeDiagramSource, markdownToHtml } from "./markdown";

describe("markdownToHtml", () => {
  it("renders the required block and inline Markdown features", () => {
    const html = markdownToHtml(
      [
        "# Title",
        "",
        "A paragraph with **bold**, *italic*, and ~~removed~~ text.",
        "",
        "- first",
        "- second",
        "",
        "1. ordered",
        "2. list",
        "",
        "| A | B |",
        "| --- | --- |",
        "| 1 | 2 |",
        "",
        "> A useful quote",
        "",
        "```ts",
        "const count = 1;",
        "```",
        "",
        "`inlineCode` [link](https://example.com)",
        "",
        "---",
      ].join("\n"),
    );

    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>italic</em>");
    expect(html).toContain("<del>removed</del>");
    expect(html).toContain("<ul>");
    expect(html).toContain("<ol>");
    expect(html).toContain("<table>");
    expect(html).toContain("<blockquote>");
    expect(html).toContain('<pre data-language="ts"><code class="language-ts">');
    expect(html).toContain("<code>inlineCode</code>");
    expect(html).toContain('<a href="https://example.com">link</a>');
    expect(html).toContain("<hr>");
  });

  it("removes scripts, executable attributes, and unsafe links", () => {
    const html = markdownToHtml(
      '<script>alert("xss")</script>' +
        '<img src="image.png" alt="sample" onerror="alert(1)">' +
        '<a href="javascript:alert(1)">unsafe</a>',
    );

    expect(html).not.toContain("<script");
    expect(html).not.toContain("onerror");
    expect(html).not.toContain("javascript:");
  });

  it.each(["mermaid", "mmd"])("renders %s fences as Mermaid placeholders", (language) => {
    const source = "flowchart TD\n  A[Client] --> B[API]";
    const html = markdownToHtml(`\`\`\`${language}\n${source}\n\`\`\``);
    const document = new DOMParser().parseFromString(html, "text/html");
    const figure = document.querySelector<HTMLElement>(".diagram-block");

    expect(figure?.dataset.diagramKind).toBe("mermaid");
    expect(decodeDiagramSource(figure?.dataset.diagramSource ?? "")).toBe(source);
    expect(document.querySelector("pre > code")).toBeNull();
  });

  it.each(["plantuml", "puml"])(
    "renders %s fences as PlantUML placeholders",
    (language) => {
      const source = "@startuml\nAlice -> Bob\n@enduml";
      const html = markdownToHtml(`\`\`\`${language}\n${source}\n\`\`\``);
      const document = new DOMParser().parseFromString(html, "text/html");
      const figure = document.querySelector<HTMLElement>(".diagram-block");

      expect(figure?.dataset.diagramKind).toBe("plantuml");
      expect(decodeDiagramSource(figure?.dataset.diagramSource ?? "")).toBe(source);
    },
  );
});
