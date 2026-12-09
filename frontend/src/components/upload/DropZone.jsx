export default function DropZone({ dragging, onOpen, onDragState, onDropFile }) {
  const handle = (value) => (e) => { e.preventDefault(); onDragState(value); };
  return (
    <div className="dz" data-drag={dragging} onDragEnter={handle(true)} onDragOver={handle(true)} onDragLeave={handle(false)}
      onDrop={(e) => { e.preventDefault(); onDragState(false); onDropFile(e.dataTransfer.files?.[0]); }}>
      <button type="button" className="dz-btn" onClick={onOpen}>
        <svg className="dz-art" width="84" height="84" viewBox="0 0 84 84" aria-hidden="true" focusable="false">
          <rect className="dz-art-tile" x="3" y="3" width="78" height="78" rx="22" />
          <g className="dz-art-lines"><path d="M26 48 42 24l16 24M42 24v38" /></g>
          <g className="dz-art-nodes"><circle cx="42" cy="24" r="4.2" /><circle cx="26" cy="48" r="3.2" /><circle cx="58" cy="48" r="3.2" /><circle cx="42" cy="62" r="3.2" /></g>
        </svg>
        <span className="dz-title">{dragging ? "Release to add your file" : "Drop your CSV file here"}</span>
        <span className="dz-sub">or <span className="dz-link">browse your files</span></span>
        <span className="dz-chip">CSV files only</span>
      </button>
    </div>
  );
}
