import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { downloadPdf } from "./lib/pdf";

vi.mock("./lib/pdf", () => ({
  downloadPdf: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./lib/diagrams", () => ({
  renderDiagram: vi.fn(() => new Promise<string>(() => undefined)),
}));

describe("App", () => {
  beforeEach(() => {
    vi.mocked(downloadPdf).mockClear();
  });

  it("updates the preview after the 300 ms debounce", async () => {
    const user = userEvent.setup();
    render(<App />);
    const editor = screen.getByLabelText("Markdown source");

    await user.clear(editor);
    await user.type(editor, "# Hello Paperdown");

    expect(screen.queryByRole("heading", { name: "Hello Paperdown" })).not.toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Hello Paperdown" }, { timeout: 800 }),
    ).toBeInTheDocument();
  });

  it("pastes clipboard text and clears the document", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi.fn().mockResolvedValue("# Pasted document"),
      },
    });
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Paste from clipboard" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Markdown source")).toHaveValue("# Pasted document"),
    );

    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Markdown source")).toHaveValue("");
  });

  it("shows clipboard errors instead of replacing the document", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi.fn().mockRejectedValue(new DOMException("Denied", "NotAllowedError")),
      },
    });
    render(<App />);
    const editor = screen.getByLabelText("Markdown source");
    const original = (editor as HTMLTextAreaElement).value;

    await user.click(screen.getByRole("button", { name: "Paste from clipboard" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Clipboard access was denied");
    expect(editor).toHaveValue(original);
  });

  it("starts the printable PDF workflow from the current preview", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Download PDF" }));

    await waitFor(() => expect(downloadPdf).toHaveBeenCalledOnce());
  });

  it("disables PDF export while a diagram is rendering", async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: vi
          .fn()
          .mockResolvedValue("```mermaid\nflowchart TD\n  A-->B\n```"),
      },
    });
    render(<App />);

    await user.click(screen.getByRole("button", { name: "Paste from clipboard" }));

    const button = await screen.findByRole("button", {
      name: "Rendering diagrams...",
    });
    expect(button).toBeDisabled();
  });
});
