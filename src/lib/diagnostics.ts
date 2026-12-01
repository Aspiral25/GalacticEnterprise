import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import { normalizeError } from "./invoke";

export function logFrontendError(context: string, error: unknown) {
  const message = `${context}: ${normalizeError(error).message}`;
  void tauriInvoke("log_frontend_error", { message }).catch(() => undefined);
}
