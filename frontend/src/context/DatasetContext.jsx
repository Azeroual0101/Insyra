import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { getDatasets } from "../services/api";

const DatasetContext = createContext(null);
const KEY = "datapilot.dataset";

export function DatasetProvider({ children }) {
  const [selectedDataset, setSelectedDatasetState] = useState(() => sessionStorage.getItem(KEY) || "");
  const [datasets, setDatasets] = useState([]);
  const [status, setStatus] = useState("idle"); // idle | loading | ready | error
  const [error, setError] = useState("");

  const setSelectedDataset = useCallback((id) => {
    const next = id || "";
    setSelectedDatasetState(next);
    if (next) sessionStorage.setItem(KEY, next);
    else sessionStorage.removeItem(KEY);
  }, []);

  // One shared list for the switcher, the upload page and the workspace.
  const refreshDatasets = useCallback(async () => {
    setStatus("loading");
    try {
      const list = await getDatasets();
      setDatasets(list);
      setStatus("ready");
      setError("");
      return list;
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Unable to load datasets.");
      return [];
    }
  }, []);

  const value = useMemo(
    () => ({ selectedDataset, setSelectedDataset, datasets, datasetsStatus: status, datasetsError: error, refreshDatasets }),
    [selectedDataset, setSelectedDataset, datasets, status, error, refreshDatasets]
  );
  return <DatasetContext.Provider value={value}>{children}</DatasetContext.Provider>;
}

export function useDataset() {
  const context = useContext(DatasetContext);
  if (!context) throw new Error("useDataset must be called within DatasetProvider");
  return context;
}
