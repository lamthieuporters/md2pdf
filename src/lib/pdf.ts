function waitForImages(preview: HTMLElement, timeoutMs: number): Promise<void> {
  const images = Array.from(preview.querySelectorAll("img"));

  if (images.length === 0) {
    return Promise.resolve();
  }

  const imageLoads = images.map(
    (image) =>
      new Promise<void>((resolve, reject) => {
        if (image.complete) {
          if (image.naturalWidth > 0) {
            resolve();
          } else {
            reject(new Error(`Image could not be loaded: ${image.alt || image.src}`));
          }
          return;
        }

        image.addEventListener("load", () => resolve(), { once: true });
        image.addEventListener(
          "error",
          () => reject(new Error(`Image could not be loaded: ${image.alt || image.src}`)),
          { once: true },
        );
      }),
  );

  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      reject(new Error("Images could not be loaded before PDF preparation timed out."));
    }, timeoutMs);

    Promise.all(imageLoads)
      .then(() => resolve())
      .catch(reject)
      .finally(() => window.clearTimeout(timeout));
  });
}

export async function downloadPdf(
  preview: HTMLElement,
  imageTimeoutMs = 8_000,
): Promise<void> {
  if (preview.querySelector(".diagram-loading, .diagram-error, [aria-busy='true']")) {
    throw new Error(
      "Wait for all diagrams to finish rendering and fix diagram errors before exporting.",
    );
  }

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.left = "-10000px";
  frame.style.width = "1px";
  frame.style.height = "1px";
  frame.style.border = "0";
  frame.style.opacity = "0";
  frame.style.pointerEvents = "none";

  try {
    await waitForImages(preview, imageTimeoutMs);
    document.body.append(frame);

    const printWindow = frame.contentWindow;
    const printDocument = frame.contentDocument;

    if (!printWindow || !printDocument) {
      throw new Error("The isolated PDF preview could not be created.");
    }

    const previewClone = preview.cloneNode(true) as HTMLElement;
    const documentTitle = "markdown-document";

    printDocument.open();
    printDocument.write(`<!doctype html>
      <html lang="en">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>${documentTitle}</title>
          <style>${paperdownStyles}</style>
        </head>
        <body>${previewClone.outerHTML}</body>
      </html>`);
    printDocument.close();

    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    await waitForImages(printDocument.body, imageTimeoutMs);
    printWindow.print();
  } finally {
    frame.remove();
  }
}
import paperdownStyles from "../styles.css?raw";

