import { pdf } from "@react-pdf/renderer";
import { DocumentPdf } from "../pdf/DocumentPdf";
import { invoke } from "./invoke";
import { logFrontendError } from "./diagnostics";
import type { BusinessProfile, DocumentDetail } from "./types";

export async function downloadDocumentPdf(
  detail: DocumentDetail,
  profile: BusinessProfile,
): Promise<string | null> {
  try {
    const blob = await pdf(<DocumentPdf detail={detail} profile={profile} />).toBlob();
    const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
    const filename = `${detail.document.number.replace(/[^a-z0-9-]/gi, "_")}.pdf`;
    return await invoke<string | null>("save_pdf_bytes", { name: filename, bytes });
  } catch (error) {
    logFrontendError("PDF generation", error);
    throw error;
  }
}
