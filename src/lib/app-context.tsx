import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { invoke, normalizeError } from "./invoke";
import type { SetupStatus } from "./types";

interface AppContextValue {
  status: SetupStatus | null;
  loading: boolean;
  refresh: () => Promise<void>;
  clearConnection: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setStatus(await invoke<SetupStatus>("initialize"));
    } catch (error) {
      setStatus({
        configured: false,
        connected: false,
        message: normalizeError(error).message,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Once configured, poll until the background database connection becomes ready.
  useEffect(() => {
    if (!status?.configured || status.connected) return;
    const timer = window.setInterval(() => {
      invoke<SetupStatus>("get_setup_status")
        .then(setStatus)
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [status?.configured, status?.connected]);

  const clearConnection = useCallback(async () => {
    await invoke("clear_connection");
    await refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ status, loading, refresh, clearConnection }),
    [status, loading, refresh, clearConnection],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
