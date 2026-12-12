import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { DatasetProvider } from "./context/DatasetContext";
import { ShellProvider } from "./context/ShellContext";
import AppShell from "./components/shell/AppShell";
import LandingPage from "./pages/LandingPage";
import UploadPage from "./pages/UploadPage";
import ChatPage from "./pages/ChatPage";
import ProvisionalPage from "./pages/ProvisionalPage";
import StartPage from "./pages/StartPage";
import DashboardPage from "./pages/DashboardPage";

// Handles "/#section" links and resets scroll on page change.
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <DatasetProvider>
        <ShellProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/start" element={<StartPage />} />
            {/* In-app routes share ONE persistent shell (sidebar state survives navigation). */}
            <Route element={<AppShell />}>
              <Route path="/workspace" element={<ChatPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/upload" element={<UploadPage />} />
            </Route>
            <Route path="/privacy" element={<ProvisionalPage page="privacy" />} />
            <Route path="/terms" element={<ProvisionalPage page="terms" />} />
            <Route path="/cookies" element={<ProvisionalPage page="cookies" />} />
            <Route path="/docs" element={<ProvisionalPage page="docs" />} />
            <Route path="/contact" element={<ProvisionalPage page="contact" />} />
            <Route path="/support" element={<ProvisionalPage page="support" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ShellProvider>
      </DatasetProvider>
    </BrowserRouter>
  );
}
