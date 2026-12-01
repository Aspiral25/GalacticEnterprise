import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ClipboardList,
  Copy,
  Download,
  FilePlus2,
  FileText,
  Link2,
  Pencil,
  ReceiptText,
  Search,
  Trash2,
} from "lucide-react";
import { useToast } from "../components/ToastProvider";
import { useApp } from "../lib/app-context";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  Input,
  LinkIndicator,
  PageHeader,
  SortHeader,
  TableSkeleton,
} from "../components/ui";
import { kindLabel, money, shortDate, statusLabel, statusTone } from "../lib/documents";
import { invoke, normalizeError } from "../lib/invoke";
import type {
  BusinessProfile,
  DocumentDetail,
  DocumentKind,
  DocumentStatus,
  DocumentView,
} from "../lib/types";
import { cn } from "../lib/utils";
import { useSort } from "../lib/useSort";

const tabs = [
  { key: "", label: "All", icon: FileText },
  { key: "quotation", label: "Quotations", icon: ClipboardList },
  { key: "invoice", label: "Invoices", icon: FileText },
  { key: "receipt", label: "Receipts", icon: ReceiptText },
] as const;

const statuses: Array<DocumentStatus | ""> = ["", "created", "converted", "closed"];

export function Documents() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();
  const { status: appStatus } = useApp();
  const queryParam = params.get("q") ?? "";
  const [active, setActive] = useState<DocumentKind | "">(queryParam ? "" : "quotation");
  const [documents, setDocuments] = useState<DocumentView[]>([]);
  const [search, setSearch] = useState(queryParam);
  const [status, setStatus] = useState<DocumentStatus | "">("");
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);

  // Keep the list in sync when the global search navigates to this route
  // without remounting it (e.g. /documents?q=INV-2026).
  useEffect(() => {
    setSearch(queryParam);
    if (queryParam) setActive("");
  }, [queryParam]);

  const load = useCallback(async () => {
    const request = ++requestId.current;
    setLoading(true);
    try {
      const result = await invoke<DocumentView[]>("list_documents", {
        kind: active || null,
        status: status || null,
        search: search || null,
      });
      if (request === requestId.current) setDocuments(result);
    } catch (error) {
      if (request === requestId.current) {
        toast.show(normalizeError(error).message, "error");
      }
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [active, search, status, toast]);

  useEffect(() => {
    if (!appStatus?.connected) return;
    // Debounce typed searches and discard stale responses.
    const handle = window.setTimeout(() => void load(), 250);
    return () => window.clearTimeout(handle);
  }, [load, appStatus?.connected]);

  const { sorted, sort, toggle } = useSort(
    documents,
    {
      number: (document) => document.number,
      client: (document) => document.client_name,
      date: (document) => document.issue_date,
      status: (document) => document.status,
      total: (document) => document.total_cents,
    },
    "date",
  );

  async function convert(document: DocumentView) {
    const target = document.kind === "quotation" ? "invoice" : "receipt";
    try {
      const result = await invoke<DocumentDetail>("convert_document", {
        id: document.id,
        target,
      });
      toast.show(`Created ${result.document.number}`);
      navigate(`/documents/${result.document.id}`);
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  async function duplicate(document: DocumentView) {
    try {
      const result = await invoke<DocumentDetail>("duplicate_document", { id: document.id });
      toast.show(`Duplicated as ${result.document.number}`);
      navigate(`/documents/${result.document.id}/edit`);
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  async function download(document: DocumentView) {
    try {
      const [detail, profile] = await Promise.all([
        invoke<DocumentDetail>("get_document", { id: document.id }),
        invoke<BusinessProfile>("get_business_profile"),
      ]);
      const { downloadDocumentPdf } = await import("../lib/pdf");
      const path = await downloadDocumentPdf(detail, profile);
      if (path) toast.show(`PDF saved to ${path}`);
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  async function remove(document: DocumentView) {
    if (!window.confirm(`Delete ${document.number}? This cannot be undone.`)) return;
    try {
      await invoke("delete_document", { id: document.id });
      toast.show("Document deleted");
      await load();
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Documents"
        description="Create, convert, search and export all business documents."
        actions={
          <Button onClick={() => navigate(`/documents/new?kind=${active || "quotation"}`)}>
            <FilePlus2 className="h-4 w-4" />{" "}
            {active ? `New ${kindLabel[active].toLowerCase()}` : "New document"}
          </Button>
        }
      />

      <div className="mb-5 flex gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActive(tab.key)}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition",
                active === tab.key
                  ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
                  : "text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800",
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader
          title={active ? `${kindLabel[active]}s` : "All documents"}
          description={`${sorted.length} document${sorted.length === 1 ? "" : "s"}`}
        />
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search number or client…"
              className="pl-9"
            />
          </div>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as DocumentStatus | "")}
            className="input-base w-44"
          >
            <option value="">All statuses</option>
            {statuses
              .filter(Boolean)
              .map((item) => (
                <option key={item} value={item}>
                  {statusLabel[item as DocumentStatus]}
                </option>
              ))}
          </select>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <TableSkeleton columns={7} />
          ) : sorted.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No documents found"
              description="Create a document or adjust your search and filters."
              action={
                <Button onClick={() => navigate(`/documents/new?kind=${active || "quotation"}`)}>
                  <FilePlus2 className="h-4 w-4" /> New document
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <SortHeader label="Number" active={sort.key === "number"} direction={sort.direction} onClick={() => toggle("number")} />
                    <SortHeader label="Client" active={sort.key === "client"} direction={sort.direction} onClick={() => toggle("client")} />
                    <SortHeader label="Date" active={sort.key === "date"} direction={sort.direction} onClick={() => toggle("date")} />
                    <SortHeader label="Status" active={sort.key === "status"} direction={sort.direction} onClick={() => toggle("status")} />
                    <th className="px-5 py-3 font-medium">Source</th>
                    <SortHeader label="Total" active={sort.key === "total"} direction={sort.direction} onClick={() => toggle("total")} className="text-right" />
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sorted.map((document) => (
                    <tr
                      key={document.id}
                      className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      onClick={() => navigate(`/documents/${document.id}`)}
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <LinkIndicator state={document.link_state} />
                          <span className="font-mono text-xs font-medium text-brand-700 dark:text-brand-300">
                            {document.number}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 dark:text-slate-200">
                        {document.client_name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {shortDate(document.issue_date)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={statusTone(document.status)}>
                          {statusLabel[document.status]}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                        {document.quotation_number ? (
                          <span className="inline-flex items-center gap-1">
                            <Link2 className="h-3 w-3" /> {document.quotation_number}
                          </span>
                        ) : document.invoice_number ? (
                          <span className="inline-flex items-center gap-1">
                            <Link2 className="h-3 w-3" /> {document.invoice_number}
                          </span>
                        ) : (
                          "Manual"
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium tabular-nums text-slate-800 dark:text-slate-100">
                        {money(document.total_cents)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            title="Download PDF"
                            onClick={(event) => {
                              event.stopPropagation();
                              void download(document);
                            }}
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          {(document.status === "created" ||
                            (document.status === "converted" && !document.has_children)) &&
                            (document.kind === "quotation" || document.kind === "invoice") && (
                            <button
                              type="button"
                              title={
                                document.status === "converted"
                                  ? document.kind === "quotation"
                                    ? "Reconvert to invoice"
                                    : "Reissue receipt"
                                  : document.kind === "quotation"
                                    ? "Convert to invoice"
                                    : "Issue receipt"
                              }
                              onClick={(event) => {
                                event.stopPropagation();
                                void convert(document);
                              }}
                              className="rounded-lg p-2 text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-500/10"
                            >
                              <Link2 className="h-4 w-4" />
                            </button>
                          )}
                          {document.status === "created" && (
                            <button
                              type="button"
                              title="Edit document"
                              onClick={(event) => {
                                event.stopPropagation();
                                navigate(`/documents/${document.id}/edit`);
                              }}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {document.status === "created" && !document.has_children && (
                            <button
                              type="button"
                              title="Delete document"
                              onClick={(event) => {
                                event.stopPropagation();
                                void remove(document);
                              }}
                              className="rounded-lg p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Duplicate"
                            onClick={(event) => {
                              event.stopPropagation();
                              void duplicate(document);
                            }}
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
