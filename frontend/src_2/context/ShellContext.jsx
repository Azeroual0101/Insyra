import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useMediaQuery from "../hooks/useMediaQuery";

/* Single source of truth for the app shell.
   - Lives ABOVE the routes, so the sidebar state survives every navigation.
   - `pref` is the user's explicit choice (persisted). Without a choice the layout adapts:
     expanded on desktop, collapsed rail on tablets, drawer on phones.
   - The mobile drawer is never persisted and always closes on route change. */
const ShellContext = createContext(null);
const KEY = "insyra.sidebar";

function readPref() {
  try { const v = localStorage.getItem(KEY); return v === "collapsed" ? true : v === "expanded" ? false : null; }
  catch { return null; }
}

export function ShellProvider({ children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width: 860px)");
  const isTablet = useMediaQuery("(min-width: 861px) and (max-width: 1180px)");
  const [pref, setPref] = useState(readPref);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newChatNonce, setNewChatNonce] = useState(0);

  const collapsed = isMobile ? false : pref ?? isTablet;

  const toggle = useCallback(() => {
    const next = !collapsed;
    setPref(next);
    try { localStorage.setItem(KEY, next ? "collapsed" : "expanded"); } catch { /* ignore */ }
  }, [collapsed]);

  const openMobile = useCallback(() => setMobileOpen(true), []);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  useEffect(() => { setMobileOpen(false); }, [pathname]);
  useEffect(() => { if (!isMobile) setMobileOpen(false); }, [isMobile]);
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setMobileOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const requestNewChat = useCallback(() => {
    setNewChatNonce((n) => n + 1);
    if (pathname !== "/workspace") navigate("/workspace");
    setMobileOpen(false);
  }, [navigate, pathname]);

  const value = useMemo(
    () => ({ collapsed, isMobile, mobileOpen, toggle, openMobile, closeMobile, newChatNonce, requestNewChat }),
    [collapsed, isMobile, mobileOpen, toggle, openMobile, closeMobile, newChatNonce, requestNewChat]
  );
  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>;
}

export function useShell() {
  const ctx = useContext(ShellContext);
  if (!ctx) throw new Error("useShell must be used within ShellProvider");
  return ctx;
}
