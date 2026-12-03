import { useEffect, useState } from "react";
import { check, Update } from "@tauri-apps/plugin-updater";

interface UseUpdaterReturn {
  update: Update | null;
  checking: boolean;
  error: Error | null;
  checkForUpdate: () => Promise<void>;
  downloadAndInstall: () => Promise<void>;
}

export function useUpdater(): UseUpdaterReturn {
  const [update, setUpdate] = useState<Update | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const checkForUpdate = async () => {
    setChecking(true);
    setError(null);
    try {
      const availableUpdate = await check();
      setUpdate(availableUpdate);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Update check failed"));
      setUpdate(null);
    } finally {
      setChecking(false);
    }
  };

  const downloadAndInstall = async () => {
    if (!update) return;
    setChecking(true);
    try {
      await update.downloadAndInstall();
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Update install failed"));
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkForUpdate();
    const interval = setInterval(checkForUpdate, 4 * 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return { update, checking, error, checkForUpdate, downloadAndInstall };
}