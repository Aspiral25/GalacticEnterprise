import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeDollarSign,
  CircleDollarSign,
  ClipboardList,
  Clock,
  FilePlus2,
  FileText,
  ReceiptText,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { useToast } from "../components/ToastProvider";
import { useApp } from "../lib/app-context";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  LinkIndicator,
} from "../components/ui";
import { kindLabel, money, shortDate, statusLabel, statusTone } from "../lib/documents";
import { invoke, normalizeError } from "../lib/invoke";
import { cn } from "../lib/utils";
import type { DashboardData, DocumentDetail, DocumentView } from "../lib/types";

const kpiConfig = [
  {
    key: "quotations_not_converted" as const,
    label: "Quotations not converted",
    icon: ClipboardList,
    hint: "Awaiting an invoice",
    tone: "text-amber-600 dark:text-amber-400",
    currency: false,
  },
  {
    key: "invoices_without_receipt" as const,
    label: "Invoices without receipt",
    icon: ReceiptText,
    hint: "Awaiting payment receipt",
    tone: "text-sky-600 dark:text-sky-400",
    currency: false,
  },
  {
    key: "outstanding_cents" as const,
    label: "Outstanding amount",
    icon: CircleDollarSign,
    hint: "Unpaid invoices net of receipts",
    tone: "text-brand-600 dark:text-brand-400",
    currency: true,
  },
  {
    key: "overdue_count" as const,
    label: "Overdue invoices",
    icon: Clock,
    hint: "Past due with no receipt",
    tone: "text-red-600 dark:text-red-400",
    currency: false,
  },
  {
    key: "received_this_month_cents" as const,
    label: "Received this month",
    icon: TrendingUp,
    hint: "Receipts issued this month",
    tone: "text-emerald-600 dark:text-emerald-400",
    currency: true,
  },
];

export function Dashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const { status } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await invoke<DashboardData>("get_dashboard"));
    } catch (err) {
      setError(normalizeError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!status?.connected) return;
    void load();
  }, [load, status?.connected]);

  async function convert(document: DocumentView, target: "invoice" | "receipt") {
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

  const pipeline = [
    {
      label: "Quotations",
      code: "QUO",
      icon: ClipboardList,
      value: data?.pipeline.quotations ?? 0,
      color: "text-amber-600 dark:text-amber-400",
    },
    {
      label: "Invoices",
      code: "INV",
      icon: FileText,
      value: data?.pipeline.invoices ?? 0,
      color: "text-brand-600 dark:text-brand-400",
    },
    {
      label: "Receipts",
      code: "RCP",
      icon: BadgeDollarSign,
      value: data?.pipeline.receipts ?? 0,
      color: "text-emerald-600 dark:text-emerald-400",
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Your document pipeline at a glance — from quotation to receipt.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => navigate("/documents/new?kind=quotation")}>
            <ClipboardList className="h-4 w-4" /> New quotation
          </Button>
          <Button variant="secondary" onClick={() => navigate("/documents/new?kind=invoice")}>
            <FileText className="h-4 w-4" /> New invoice
          </Button>
          <Button onClick={() => navigate("/documents/new?kind=receipt")}>
            <ReceiptText className="h-4 w-4" /> New receipt
          </Button>
        </div>
      </div>

      {error && (
        <Card className="shrink-0 border-red-200 bg-red-50/60 dark:border-red-500/30 dark:bg-red-500/10">
          <CardContent className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-red-800 dark:text-red-300">
                Could not load dashboard data
              </p>
              <pre className="mt-1 max-h-16 overflow-auto font-mono text-[11px] whitespace-pre-wrap break-all text-red-700 dark:text-red-300">
                {error}
              </pre>
            </div>
            <Button variant="secondary" onClick={() => void load()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid shrink-0 grid-cols-2 gap-4 xl:grid-cols-5">
        {kpiConfig.map((kpi) => {
          const Icon = kpi.icon;
          const value = data ? data.kpis[kpi.key] : 0;
          return (
            <Card key={kpi.key} className="px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {kpi.label}
                  </p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    {loading ? "…" : kpi.currency ? money(value) : value}
                  </p>
                </div>
                <div className={`shrink-0 rounded-lg bg-slate-100 p-2 dark:bg-slate-800 ${kpi.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-1 truncate text-[11px] text-slate-400 dark:text-slate-500">
                {kpi.hint}
              </p>
            </Card>
          );
        })}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex min-h-0 flex-col gap-4 lg:col-span-7">
          <Card className="shrink-0">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Conversion pipeline
              </h2>
              <Badge tone={loading ? "slate" : "green"}>
                <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Live
              </Badge>
            </div>
            <div className="flex items-center gap-2 px-4 py-3">
              {pipeline.map((stage, index) => {
                const Icon = stage.icon;
                return (
                  <div key={stage.code} className="flex flex-1 items-center gap-2">
                    <div className="flex flex-1 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                      <div className={`shrink-0 rounded-lg bg-white p-2 dark:bg-slate-900 ${stage.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xl font-semibold leading-tight text-slate-900 dark:text-white">
                          {stage.value}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {stage.label} <span className="font-mono text-slate-400">· {stage.code}</span>
                        </p>
                      </div>
                    </div>
                    {index < pipeline.length - 1 && (
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-700" />
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="flex min-h-0 flex-1 flex-col">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Recent documents
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  The latest quotations, invoices and receipts.
                </p>
              </div>
              <Button variant="ghost" onClick={() => navigate("/documents")}>
                View all <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            <CardContent className="min-h-0 flex-1 overflow-auto p-0">
              {!data || data.recent_documents.length === 0 ? (
                <EmptyState
                  icon={<FilePlus2 className="h-5 w-5" />}
                  title="No documents yet"
                  description="Create a document and it will appear here with its conversion status."
                  action={
                    <Button onClick={() => navigate("/documents/new?kind=quotation")}>
                      New quotation
                    </Button>
                  }
                />
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50/95 text-[11px] uppercase tracking-wide text-slate-500 backdrop-blur dark:bg-slate-800/95 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-2 font-medium">Number</th>
                      <th className="px-4 py-2 font-medium">Client</th>
                      <th className="px-4 py-2 font-medium">Type</th>
                      <th className="px-4 py-2 font-medium">Date</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                      <th className="px-4 py-2 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.recent_documents.map((document) => (
                      <tr
                        key={document.id}
                        className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        onClick={() => navigate(`/documents/${document.id}`)}
                      >
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-1.5">
                            <LinkIndicator state={document.link_state} />
                            <span className="font-mono text-xs font-medium text-brand-700 dark:text-brand-300">
                              {document.number}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2 text-slate-700 dark:text-slate-200">
                          {document.client_name}
                        </td>
                        <td className="px-4 py-2 text-slate-600 dark:text-slate-300">
                          {kindLabel[document.kind]}
                        </td>
                        <td className="px-4 py-2 text-slate-600 dark:text-slate-300">
                          {shortDate(document.issue_date)}
                        </td>
                        <td className="px-4 py-2">
                          <Badge tone={statusTone(document.status)}>
                            {statusLabel[document.status]}
                          </Badge>
                        </td>
                        <td className="px-4 py-2 text-right font-medium tabular-nums text-slate-800 dark:text-slate-100">
                          {money(document.total_cents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex min-h-0 flex-col gap-4 lg:col-span-5">
          <AwaitingCard
            className="flex-1"
            title="Quotations awaiting conversion"
            description="Created quotations with no invoice yet."
            documents={data?.awaiting_quotations ?? []}
            actionLabel="Convert to invoice"
            onConvert={(document) => void convert(document, "invoice")}
            onOpen={(id) => navigate(`/documents/${id}`)}
          />
          <AwaitingCard
            className="flex-1"
            title="Invoices awaiting receipt"
            description="Invoices with no payment receipt issued yet."
            documents={data?.awaiting_receipts ?? []}
            actionLabel="Issue receipt"
            onConvert={(document) => void convert(document, "receipt")}
            onOpen={(id) => navigate(`/documents/${id}`)}
          />
        </div>
      </div>
    </div>
  );
}

function AwaitingCard({
  title,
  description,
  documents,
  actionLabel,
  onConvert,
  onOpen,
  className,
}: {
  title: string;
  description: string;
  documents: DocumentView[];
  actionLabel: string;
  onConvert: (document: DocumentView) => void;
  onOpen: (id: string) => void;
  className?: string;
}) {
  return (
    <Card className={cn("flex min-h-0 flex-col", className)}>
      <div className="shrink-0 border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{description}</p>
      </div>
      <CardContent className="min-h-0 flex-1 overflow-y-auto p-0">
        {documents.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-5 w-5" />}
            title="Nothing awaiting action"
            description="Documents that need conversion will appear here."
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {documents.map((document) => (
              <div
                key={document.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => onOpen(document.id)}
                  className="min-w-0 text-left"
                >
                  <p className="truncate font-mono text-xs font-medium text-brand-700 dark:text-brand-300">
                    {document.number}
                  </p>
                  <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                    {document.client_name} · {money(document.total_cents)}
                  </p>
                </button>
                <Button variant="secondary" onClick={() => onConvert(document)}>
                  {actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
