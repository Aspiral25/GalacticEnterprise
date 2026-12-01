import type { DocumentKind, DocumentStatus } from "./types";
import { formatCents } from "./money";

export const kindLabel: Record<DocumentKind, string> = {
  quotation: "Quotation",
  invoice: "Invoice",
  receipt: "Receipt",
};

export const statusLabel: Record<DocumentStatus, string> = {
  created: "Created",
  converted: "Converted",
  closed: "Closed",
};

type Tone = "slate" | "green" | "blue" | "amber" | "red" | "indigo";

export function statusTone(status: DocumentStatus): Tone {
  switch (status) {
    case "converted":
      return "indigo";
    case "closed":
      return "green";
    default:
      return "amber";
  }
}

export function money(cents: number): string {
  return formatCents(cents);
}

export function shortDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
