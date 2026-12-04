type MarkdownEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

export function MarkdownEditor({ value, onChange }: MarkdownEditorProps) {
  return (
    <section className="editor-panel" aria-labelledby="editor-heading">
      <div className="panel-heading">
        <div>
          <span className="panel-kicker">Source</span>
          <h2 id="editor-heading">Markdown</h2>
        </div>
        <span className="character-count">{value.length.toLocaleString()} chars</span>
      </div>

      <div className="editor-frame">
        <textarea
          aria-label="Markdown source"
          value={value}
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
          placeholder={"Start typing or paste Markdown here...\n\n# Your document title"}
        />
      </div>
    </section>
  );
}
