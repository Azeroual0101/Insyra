import Icon from "../Icons";
import { useShell } from "../../context/ShellContext";

// Shared top bar: opens the drawer on phones, hosts page-specific content (title, dataset switcher…).
export default function Topbar({ title, children, actions }) {
  const { isMobile, openMobile, requestNewChat } = useShell();
  return (
    <header className="topbar">
      {isMobile && (
        <button type="button" className="icon-btn" onClick={openMobile} aria-label="Open menu" aria-controls="app-sidebar"><Icon name="menu" size={20} /></button>
      )}
      {title && <h1 className="topbar-title">{title}</h1>}
      <div className="topbar-main">{children}</div>
      <div className="topbar-actions">
        {actions}
        {isMobile && <button type="button" className="icon-btn" onClick={requestNewChat} aria-label="New conversation"><Icon name="plus" size={20} /></button>}
      </div>
    </header>
  );
}
