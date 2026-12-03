import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Copy,
  Download,
  FileText,
  Link2,
  Pencil,
  Printer,
  Trash2,
} from "lucide-react";
import { useToast } from "../components/ToastProvider";
import { useApp } from "../lib/app-context";
import { Badge, Button, Card, CardContent, CardHeader, LinkIndicator, PageHeader } from "../components/ui";
import { kindLabel, money, shortDate, statusLabel, statusTone } from "../lib/documents";
import { invoke, normalizeError } from "../lib/invoke";
import type {
  BusinessProfile,
  DocumentDetail as DocumentDetailData,
  DocumentStatus,
  DocumentView,
} from "../lib/types";

export function DocumentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { status } = useApp();
  const [data, setData] = useState<DocumentDetailData | null>(null);
  const [children, setChildren] = useState<DocumentView[]>([]);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    if (!id || !status?.connected) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, links] = await Promise.all([
        invoke<DocumentDetailData>("get_document", { id }),
        invoke<DocumentView[]>("get_document_links", { id }),
      ]);
      setData(detail);
      setChildren(links);
    } catch (err) {
      setData(null);
      setChildren([]);
      setError(normalizeError(err).message);
    } finally {
      setLoading(false);
    }
  }, [id, status?.connected]);

  useEffect(() => {
    if (!status?.connected) return;
    void load();
  }, [load, status?.connected]);

  useEffect(() => {
    if (!status?.connected) return;
    invoke<BusinessProfile>("get_business_profile").then(setProfile).catch(() => undefined);
  }, [status?.connected]);

  async function handleDownload() {
    if (!data || !profile) return;
    setDownloading(true);
    try {
      const { downloadDocumentPdf } = await import("../lib/pdf");
      const path = await downloadDocumentPdf(data, profile);
      toast.show(path ? `PDF saved to ${path}` : "PDF export cancelled");
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    } finally {
      setDownloading(false);
    }
  }

  async function convert(target: "invoice" | "receipt") {
    if (!data) return;
    try {
      const result = await invoke<DocumentDetailData>("convert_document", {
        id: data.document.id,
        target,
      });
      toast.show(`Created ${result.document.number}`);
      navigate(`/documents/${result.document.id}`);
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  async function duplicate() {
    if (!data) return;
    try {
      const result = await invoke<DocumentDetailData>("duplicate_document", {
        id: data.document.id,
      });
      toast.show(`Duplicated as ${result.document.number}`);
      navigate(`/documents/${result.document.id}/edit`);
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  async function remove() {
    if (!data || !window.confirm(`Delete ${data.document.number}?`)) return;
    try {
      await invoke("delete_document", { id: data.document.id });
      toast.show("Document deleted");
      navigate("/documents");
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  async function changeStatus(status: DocumentStatus) {
    if (!data) return;
    try {
      await invoke("set_document_status", { id: data.document.id, status });
      await load();
      toast.show("Status updated");
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  if (loading) {
    return <div className="text-sm text-slate-500">Loading document…</div>;
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-3 py-6">
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            Could not load this document
          </p>
          <pre className="max-w-full whitespace-pre-wrap break-all font-mono text-xs text-red-600 dark:text-red-400">
            {error ?? "Document not found"}
          </pre>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => navigate("/documents")}>
              Back to documents
            </Button>
            <Button onClick={() => void load()}>Retry</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const document = data.document;

  return (
    <>
      <div className="no-print">
        <PageHeader
          title={
            <span className="inline-flex items-center gap-2">
              <LinkIndicator state={document.link_state} />
              {document.number}
            </span>
          }
          description={`${kindLabel[document.kind]} for ${document.client_name} · ${shortDate(document.issue_date)}`}
          actions={
            <>
              <Button variant="secondary" onClick={() => navigate(-1)}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button
                variant="secondary"
                onClick={() => void handleDownload()}
                loading={downloading}
                disabled={!profile}
              >
                <Download className="h-4 w-4" /> Download PDF
              </Button>
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print
              </Button>
              {(document.status === "created" ||
                (document.status === "converted" && !document.has_children)) &&
                document.kind === "quotation" && (
                  <Button onClick={() => void convert("invoice")}>
                    <Link2 className="h-4 w-4" />
                    {document.status === "converted" ? "Reconvert to invoice" : "Convert to invoice"}
                  </Button>
                )}
              {(document.status === "created" ||
                (document.status === "converted" && !document.has_children)) &&
                document.kind === "invoice" && (
                  <Button onClick={() => void convert("receipt")}>
                    <Link2 className="h-4 w-4" />
                    {document.status === "converted" ? "Reissue receipt" : "Issue receipt"}
                  </Button>
                )}
            </>
          }
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <Card className="print-area overflow-hidden">
          <div className="border-b border-slate-100 px-8 py-7 dark:border-slate-800">
            <div className="flex flex-wrap items-start justify-between gap-6">
              <div className="flex items-center gap-3">
                {profile?.logo_data_url ? (
                  <img
                    src={profile.logo_data_url}
                    alt="Business logo"
                    className="h-12 w-12 object-contain"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-600 text-lg font-bold text-white">
                    {profile?.name?.charAt(0) || "G"}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {profile?.name || "Your business"}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[profile?.city, profile?.country].filter(Boolean).join(", ")}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {[profile?.email, profile?.phone].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">
                  {kindLabel[document.kind]}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white">
                  {document.number}
                </p>
                <div className="mt-2">
                  <Badge tone={statusTone(document.status)}>{statusLabel[document.status]}</Badge>
                </div>
              </div>
            </div>
          </div>

          <CardContent className="px-8 py-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {document.kind === "invoice" ? "Bill to" : "Prepared for"}
                </p>
                <p className="mt-1.5 font-medium text-slate-900 dark:text-white">
                  {document.client_name}
                </p>
                {document.client_address && (
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
                    {document.client_address}
                  </p>
                )}
                {document.delivery_type && (
                  <p className="mt-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400">
                    Delivery: {document.delivery_type}
                  </p>
                )}
              </div>
              <div className="sm:text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Issued {shortDate(document.issue_date)}
                </p>
                {document.due_date && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Due {shortDate(document.due_date)}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-8 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <tr>
                    <th className="py-2 font-medium">Part number</th>
                    <th className="py-2 font-medium">Description</th>
                    <th className="py-2 text-right font-medium">Qty</th>
                    <th className="py-2 text-right font-medium">Unit price</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="py-3 font-mono text-xs text-brand-700 dark:text-brand-300">
                        {line.part_number || "—"}
                      </td>
                      <td className="py-3 text-slate-700 dark:text-slate-200">
                        {line.description}
                      </td>
                      <td className="py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {line.quantity}
                      </td>
                      <td className="py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {money(line.unit_price_cents)}
                      </td>
                      <td className="py-3 text-right font-medium tabular-nums text-slate-800 dark:text-slate-100">
                        {money(line.line_total_cents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex justify-end">
              <div className="w-full max-w-xs space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-700">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{money(document.subtotal_cents)}</span>
                </div>
                <div className="flex justify-between text-base font-semibold text-slate-900 dark:text-white">
                  <span>Total</span>
                  <span className="tabular-nums">{money(document.total_cents)}</span>
                </div>
              </div>
            </div>

            {(document.notes || document.terms) && (
              <div className="mt-8 grid gap-6 border-t border-slate-100 pt-5 text-sm dark:border-slate-800 sm:grid-cols-2">
                {document.notes && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Notes
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                      {document.notes}
                    </p>
                  </div>
                )}
                {document.terms && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Terms
                    </p>
                    <p className="mt-1.5 whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                      {document.terms}
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5 no-print">
          <Card>
            <CardHeader title="Links" description="Conversions and source documents." />
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm capitalize text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                <LinkIndicator state={document.link_state} />
                Chain: {document.link_state}
              </div>
              {(document.quotation_number || document.invoice_number) && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Converted from
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = document.quotation_id || document.invoice_id;
                      if (targetId) navigate(`/documents/${targetId}`);
                    }}
                    className="mt-1.5 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 font-mono text-xs font-medium text-brand-700 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {document.quotation_number || document.invoice_number}
                  </button>
                </div>
              )}
              {children.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Converted to
                  </p>
                  {children.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => navigate(`/documents/${child.id}`)}
                      className="mt-1.5 flex w-full items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-left font-mono text-xs font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {child.number} · {kindLabel[child.kind]}
                    </button>
                  ))}
                </div>
              )}
              {!document.quotation_number &&
                !document.invoice_number &&
                children.length === 0 && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Created manually — no linked documents.
                  </p>
                )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Status" description="Move this document through its workflow." />
            <CardContent className="space-y-3">
              <Badge tone={statusTone(document.status)}>{statusLabel[document.status]}</Badge>
              <div className="flex flex-wrap gap-2">
                {document.status !== "closed" && (
                  <Button variant="secondary" onClick={() => void changeStatus("closed")}>
                    Close document
                  </Button>
                )}
                {document.status === "closed" && !document.has_children && (
                  <Button variant="secondary" onClick={() => void changeStatus("created")}>
                    Reopen document
                  </Button>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {document.status === "created" &&
                  "Created documents can be edited, converted, or closed."}
                {document.status === "converted" &&
                  "Converted automatically by a linked document. It can be closed but not reopened."}
                {document.status === "closed" && "Closed documents are read-only."}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Actions" />
            <CardContent className="space-y-2">
              {document.status === "created" && (
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => navigate(`/documents/${document.id}/edit`)}
                >
                  <Pencil className="h-4 w-4" /> Edit document
                </Button>
              )}
              <Button variant="secondary" className="w-full" onClick={() => void duplicate()}>
                <Copy className="h-4 w-4" /> Duplicate
              </Button>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => void handleDownload()}
                loading={downloading}
                disabled={!profile}
              >
                <Download className="h-4 w-4" /> Download PDF
              </Button>
              <Button variant="secondary" className="w-full" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print
              </Button>
              {document.status === "created" && children.length === 0 && (
                <Button variant="danger" className="w-full" onClick={() => void remove()}>
                  <Trash2 className="h-4 w-4" /> Delete document
                </Button>
              )}
              <p className="flex items-center gap-2 pt-1 text-xs text-slate-400">
                <FileText className="h-3.5 w-3.5" /> PDF uses your business profile and logo.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
