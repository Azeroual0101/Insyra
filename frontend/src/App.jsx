import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, Outlet, useLocation } from "react-router-dom";
import { DatasetProvider } from "./context/DatasetContext";
import { ShellProvider } from "./context/ShellContext";
import AppShell from "./components/shell/AppShell";
import LandingPage from "./pages/LandingPage";
import UploadPage from "./pages/UploadPage";
import ChatPage from "./pages/ChatPage";
import ProvisionalPage from "./pages/ProvisionalPage";
import StartPage from "./pages/StartPage";
import DashboardPage from "./pages/DashboardPage";
import AuthPage from "./pages/AuthPage";
import HistoryPage from "./pages/HistoryPage";
import { AuthProvider, useAuth } from "./context/AuthContext";
function Protected() {
  const {user,checking}=useAuth(); const location=useLocation();
  if (checking) return <p role="status">Chargement de votre session…</p>;
  if (!user) return <Navigate to="/login" state={{from:location.pathname+location.search}} replace/>;
  return <DatasetProvider key={user.id}><ShellProvider><Outlet/></ShellProvider></DatasetProvider>;
}
function ChatRoute(){const location=useLocation();return <ChatPage key={location.key}/>;}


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
      <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<AuthPage key="login"/>}/>
            <Route path="/register" element={<AuthPage key="register" register/>}/>
            <Route element={<Protected/>}>
            <Route path="/start" element={<StartPage />} />
            {/* In-app routes share ONE persistent shell (sidebar state survives navigation). */}
            <Route element={<AppShell />}>
              <Route path="/workspace" element={<ChatRoute />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/upload" element={<UploadPage />} />
              <Route path="/history" element={<HistoryPage/>}/>
            </Route>
            </Route>
            <Route path="/privacy" element={<ProvisionalPage page="privacy" />} />
            <Route path="/terms" element={<ProvisionalPage page="terms" />} />
            <Route path="/cookies" element={<ProvisionalPage page="cookies" />} />
            <Route path="/docs" element={<ProvisionalPage page="docs" />} />
            <Route path="/contact" element={<ProvisionalPage page="contact" />} />
            <Route path="/support" element={<ProvisionalPage page="support" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
    </BrowserRouter>
  );
}
