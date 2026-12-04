type ToolbarProps = {
  isPrinting: boolean;
  isRenderingDiagrams: boolean;
  hasDiagramErrors: boolean;
  onPaste: () => void;
  onClear: () => void;
  onDownload: () => void;
};

export function Toolbar({
  isPrinting,
  isRenderingDiagrams,
  hasDiagramErrors,
  onPaste,
  onClear,
  onDownload,
}: ToolbarProps) {
  return (
    <header className="app-toolbar">
      <a className="brand" href={import.meta.env.BASE_URL} aria-label="MD2PDF - DevSpec home">
        <span className="brand-mark" aria-hidden="true">
          M
        </span>
        <strong>MD2PDF - DevSpec</strong>
      </a>

      <div className="privacy-note">
        <span className="privacy-dot" />
        Private · browser-only
      </div>

      <nav className="toolbar-actions" aria-label="Document actions">
        <button className="button button-ghost" type="button" onClick={onPaste}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5h6m-6 0H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2m-6 0a3 3 0 0 1 6 0m-8 7h8m-8 4h6" />
          </svg>
          Paste
        </button>
        <button className="button button-ghost" type="button" onClick={onClear}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 11v6m4-6v6" />
          </svg>
          Clear
        </button>
        <button
          className="button button-primary"
          type="button"
          disabled={isPrinting || isRenderingDiagrams || hasDiagramErrors}
          onClick={onDownload}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3v12m-4-4 4 4 4-4M5 20h14" />
          </svg>
          {isRenderingDiagrams
            ? "Rendering..."
            : hasDiagramErrors
              ? "Fix diagram"
              : isPrinting
                ? "Preparing..."
                : "Download PDF"}
        </button>
      </nav>
    </header>
  );
}
