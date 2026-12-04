import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadPdf } from "./pdf";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("downloadPdf", () => {
  it("prints an isolated clone and leaves extension overlays out of it", async () => {
    const originalCreateElement = document.createElement.bind(document);
    const frame = originalCreateElement("iframe");
    const framePrint = vi.fn();
    Object.defineProperty(frame, "contentWindow", {
      configurable: true,
      value: { print: framePrint },
    });
    vi.spyOn(document, "createElement").mockImplementation((tagName, options) => {
      return tagName.toLowerCase() === "iframe"
        ? frame
        : originalCreateElement(tagName, options);
    });
    const preview = originalCreateElement("article");
    preview.innerHTML = "<h1>Clean document</h1>";
    const extensionOverlay = originalCreateElement("button");
    extensionOverlay.className = "extension-floating-button";
    document.body.append(extensionOverlay);

    await downloadPdf(preview);

    expect(framePrint).toHaveBeenCalledOnce();
    expect(frame.isConnected).toBe(false);
    expect(extensionOverlay.isConnected).toBe(true);
  });

  it("fails clearly when document images do not load", async () => {
    vi.useFakeTimers();
    const container = document.createElement("div");
    const image = document.createElement("img");
    image.src = "pending-image.png";
    container.append(image);
    const result = downloadPdf(container, 50);
    const rejection = expect(result).rejects.toThrow("Images could not be loaded");

    await vi.advanceTimersByTimeAsync(51);
    await rejection;
    expect(document.body.classList.contains("is-printing")).toBe(false);
  });

  it("rejects unresolved diagram placeholders", async () => {
    const preview = document.createElement("article");
    preview.innerHTML =
      '<figure class="diagram-block diagram-loading" aria-busy="true"></figure>';

    await expect(downloadPdf(preview)).rejects.toThrow(
      "Wait for all diagrams to finish rendering",
    );
    expect(document.querySelector("iframe")).not.toBeInTheDocument();
  });
});
