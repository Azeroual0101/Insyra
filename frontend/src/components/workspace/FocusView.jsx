import { useEffect, useRef } from "react";
import Icon from "../Icons";

// Large "focus mode" for charts and tables. Uses the native <dialog> (focus trap, Esc, backdrop).
export default function FocusView({ open, onClose, title, subtitle, actions, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="focus-dialog" aria-label={title} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && (
        <div className="focus-inner">
          <header className="focus-head">
            <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
            <div className="focus-actions">{actions}<button type="button" className="btn btn--secondary btn--sm tool-btn" onClick={onClose}><Icon name="close" size={16} /><span>Close</span></button></div>
          </header>
          <div className="focus-body">{children}</div>
        </div>
      )}
    </dialog>
  );
}
