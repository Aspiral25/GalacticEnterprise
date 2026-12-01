import { invoke as tauriInvoke } from "@tauri-apps/api/core";
import type { AppErrorPayload } from "./types";

export function normalizeError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === "string") return new Error(error);
  if (error && typeof error === "object" && "message" in error) {
    const payload = error as Partial<AppErrorPayload>;
    return new Error(payload.message ?? "Unknown error");
  }
  return new Error("Unknown error");
}

export async function invoke<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  try {
    return await tauriInvoke<T>(command, args);
  } catch (error) {
    throw normalizeError(error);
  }
}
