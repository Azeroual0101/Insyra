import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import { useShell } from "../../context/ShellContext";
import { useDataset } from "../../context/DatasetContext";

// Persistent frame for every in-app route: one sidebar instance, one datasets list.
export default function AppShell() {
  const { collapsed, isMobile } = useShell();
  const { refreshDatasets } = useDataset();
  useEffect(() => { refreshDatasets(); }, [refreshDatasets]);

  return (
    <div className="app" data-collapsed={collapsed && !isMobile}>
      <Sidebar />
      <div className="app-main"><Outlet /></div>
    </div>
  );
}
