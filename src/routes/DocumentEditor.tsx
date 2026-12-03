import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Plus, Search, Trash2 } from "lucide-react";
import { useToast } from "../components/ToastProvider";
import { useApp } from "../lib/app-context";
import { Badge, Button, Card, CardContent, CardHeader, Input, PageHeader } from "../components/ui";
import { kindLabel, money } from "../lib/documents";
import { invoke, normalizeError } from "../lib/invoke";
import { formatCents, formatCentsInput, toCents } from "../lib/money";
import type {
  Client,
  DocumentDetail,
  DocumentInput,
  DocumentKind,
  PartNumber,
} from "../lib/types";

interface LineDraft {
  key: number;
  item_id: string | null;
  part_number: string | null;
  description: string;
  quantity: string;
  price: string;
}

let nextKey = 1;

const CURRENCIES = [
  "MYR",
  "USD",
  "EUR",
  "GBP",
  "SGD",
  "AUD",
  "CAD",
  "JPY",
  "CNY",
  "HKD",
  "INR",
  "AED",
  "SAR",
];

const DELIVERY_OPTIONS = [
  "Self pick up",
  "Lalamove",
  "Grab",
  "Postage",
  "Other",
];

const blankLine = (): LineDraft => ({
  key: nextKey++,
  item_id: null,
  part_number: null,
  description: "",
  quantity: "1",
  price: "0.00",
});

function today() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function parseQuantity(value: string) {
  return Number(value.trim().replace(",", "."));
}

function quantityIsValid(value: string) {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) return false;
  return Number(normalized) > 0;
}

export function DocumentEditor() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [params] = useSearchParams();
  const toast = useToast();
  const { status: appStatus } = useApp();

  const [clients, setClients] = useState<Client[]>([]);
  const [kind, setKind] = useState<DocumentKind>(
    (params.get("kind") as DocumentKind) || "quotation",
  );
  const [clientId, setClientId] = useState("");
  const [issueDate, setIssueDate] = useState(today());
  const [dueDate, setDueDate] = useState("");
  const [currency, setCurrency] = useState("MYR");
  const [deliveryType, setDeliveryType] = useState("");
  const [deliveryOther, setDeliveryOther] = useState("");
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([blankLine()]);
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!appStatus?.connected) return;
    invoke<Client[]>("list_clients")
      .then((value) => setClients(value.filter((client) => !client.archived)))
      .catch((error) => toast.show(normalizeError(error).message, "error"));
  }, [toast, appStatus?.connected]);

  useEffect(() => {
    if (!id || !appStatus?.connected) return;
    invoke<DocumentDetail>("get_document", { id })
      .then((detail) => {
        setKind(detail.document.kind);
        setClientId(detail.document.client_id);
        setIssueDate(detail.document.issue_date);
        setDueDate(detail.document.due_date ?? "");
        setCurrency(detail.document.currency || "MYR");
        if (detail.document.delivery_type) {
          if (DELIVERY_OPTIONS.includes(detail.document.delivery_type)) {
            setDeliveryType(detail.document.delivery_type);
          } else {
            setDeliveryType("Other");
            setDeliveryOther(detail.document.delivery_type);
          }
        }
        setNotes(detail.document.notes ?? "");
        setTerms(detail.document.terms ?? "");
        setLines(
          detail.lines.length
            ? detail.lines.map((line) => ({
                key: nextKey++,
                item_id: line.item_id,
                part_number: line.part_number,
                description: line.description,
                quantity: String(line.quantity),
                price: formatCentsInput(line.unit_price_cents),
              }))
            : [blankLine()],
        );
        setLoading(false);
      })
      .catch((error) => {
        toast.show(normalizeError(error).message, "error");
        setLoading(false);
      });
  }, [id, toast, appStatus?.connected]);

  const subtotal = useMemo(() => {
    return lines.reduce((sum, line) => {
      const price = toCents(line.price);
      const quantity = parseQuantity(line.quantity);
      if (Number.isNaN(price) || !Number.isFinite(quantity)) return sum;
      return sum + Math.round(price * quantity);
    }, 0);
  }, [lines]);

  function updateLine(key: number, patch: Partial<LineDraft>) {
    setLines((current) =>
      current.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    );
  }

  async function handleSave() {
    if (!clientId) {
      toast.show("Select a client", "error");
      return;
    }
    if (lines.some((line) => !line.description.trim())) {
      toast.show("Every line needs a description", "error");
      return;
    }
    if (
      lines.some(
        (line) => !quantityIsValid(line.quantity) || Number.isNaN(toCents(line.price)),
      )
    ) {
      toast.show("Check line quantities (max 3 decimals) and prices", "error");
      return;
    }

    const resolvedDelivery = (
      deliveryType === "Other" ? deliveryOther : deliveryType
    ).trim();

    const input: DocumentInput = {
      kind,
      client_id: clientId,
      issue_date: issueDate,
      due_date: dueDate || null,
      currency,
      delivery_type: resolvedDelivery || null,
      status: "created",
      notes: notes || null,
      terms: terms || null,
      lines: lines.map((line) => ({
        item_id: line.item_id,
        part_number: line.part_number,
        description: line.description.trim(),
        quantity: parseQuantity(line.quantity),
        unit_price_cents: toCents(line.price),
      })),
    };

    setSaving(true);
    try {
      const result = id
        ? await invoke<DocumentDetail>("update_document", { id, input })
        : await invoke<DocumentDetail>("create_document", { input });
      toast.show(`${kindLabel[result.document.kind]} ${result.document.number} saved`);
      navigate(`/documents/${result.document.id}`);
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="text-sm text-slate-500">Loading document…</div>;
  }

  return (
    <>
      <PageHeader
        title={id ? `Edit ${kindLabel[kind]}` : `New ${kindLabel[kind]}`}
        description="Pick a part number to fill in the line automatically, or type a free-text line."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button onClick={() => void handleSave()} loading={saving}>
              {id ? "Save changes" : "Create document"}
            </Button>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="Details" description="Who this document is for and when it is dated." />
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Document type
                  </label>
                  <select
                    value={kind}
                    onChange={(event) => setKind(event.target.value as DocumentKind)}
                    disabled={Boolean(id)}
                    className="input-base"
                  >
                    <option value="quotation">Quotation</option>
                    <option value="invoice">Invoice</option>
                    <option value="receipt">Receipt</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Client *
                  </label>
                  <select
                    value={clientId}
                    onChange={(event) => setClientId(event.target.value)}
                    className="input-base"
                  >
                    <option value="">Select a client…</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name}
                        {client.company ? ` · ${client.company}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Issue date
                  </label>
                  <Input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Due date
                  </label>
                  <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(event) => setCurrency(event.target.value)}
                    className="input-base"
                  >
                    {CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Delivery method
                  </label>
                  <select
                    value={deliveryType}
                    onChange={(event) => setDeliveryType(event.target.value)}
                    className="input-base"
                  >
                    <option value="">No delivery / not specified</option>
                    {DELIVERY_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                {deliveryType === "Other" && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Other delivery details
                    </label>
                    <Input
                      value={deliveryOther}
                      onChange={(event) => setDeliveryOther(event.target.value)}
                      placeholder="e.g. DHL, customer arrange"
                    />
                  </div>
                )}
              </div>
              {clients.length === 0 && (
                <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  No active clients yet — add one on the Clients page first.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Line items"
              description="Start typing a part number or item name to pick from the catalogue."
              action={<Badge tone="indigo">{lines.length} lines</Badge>}
            />
            <CardContent>
              <div className="hidden grid-cols-[minmax(160px,1.4fr)_minmax(160px,1.6fr)_90px_110px_40px] gap-2 px-1 pb-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:grid">
                <span>Part number</span>
                <span>Description</span>
                <span>Qty</span>
                <span>Unit price</span>
                <span />
              </div>
              <div className="space-y-2">
                {lines.map((line) => (
                  <div
                    key={line.key}
                    className="grid gap-2 rounded-lg border border-slate-200 p-2 dark:border-slate-800 sm:grid-cols-[minmax(160px,1.4fr)_minmax(160px,1.6fr)_90px_110px_40px]"
                  >
                    <PartPicker
                      value={line.part_number ?? ""}
                      onChange={(value) =>
                        updateLine(line.key, {
                          item_id: null,
                          part_number: value || null,
                        })
                      }
                      onSelect={(part) =>
                        updateLine(line.key, {
                          item_id: part.item_id,
                          part_number: part.part_number,
                          description: part.name,
                          price: formatCentsInput(part.unit_price_cents),
                        })
                      }
                    />
                    <Input
                      value={line.description}
                      onChange={(event) => updateLine(line.key, { description: event.target.value })}
                      placeholder="Description"
                    />
                    <Input
                      inputMode="decimal"
                      value={line.quantity}
                      onChange={(event) => updateLine(line.key, { quantity: event.target.value })}
                      placeholder="Qty"
                    />
                    <Input
                      inputMode="decimal"
                      value={line.price}
                      onChange={(event) => updateLine(line.key, { price: event.target.value })}
                      placeholder="Price"
                    />
                    <button
                      type="button"
                      onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
                      disabled={lines.length === 1}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-500/10"
                      title="Remove line"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <Button
                variant="secondary"
                className="mt-3"
                onClick={() => setLines((current) => [...current, blankLine()])}
              >
                <Plus className="h-4 w-4" /> Add line
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Notes & terms" />
            <CardContent className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  className="input-base resize-none"
                  placeholder="Internal notes or a message to the client"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Terms & conditions
                </label>
                <textarea
                  value={terms}
                  onChange={(event) => setTerms(event.target.value)}
                  rows={3}
                  className="input-base resize-none"
                  placeholder="Payment due within 14 days…"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit xl:sticky xl:top-6">
          <CardHeader title="Summary" description="Calculated from your line items." />
          <CardContent>
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>Subtotal</span>
                <span className="tabular-nums">{money(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                <span>Tax / discount</span>
                <span className="text-slate-400">Not in v1</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-900 dark:border-slate-700 dark:text-white">
                <span>Total ({currency})</span>
                <span className="tabular-nums">{money(subtotal)}</span>
              </div>
            </div>
            <Button className="mt-5 w-full" onClick={() => void handleSave()} loading={saving}>
              {id ? "Save changes" : "Create document"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function PartPicker({
  value,
  onChange,
  onSelect,
}: {
  value: string;
  onChange: (value: string) => void;
  onSelect: (part: PartNumber) => void;
}) {
  const toast = useToast();
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<PartNumber[]>([]);
  const [open, setOpen] = useState(false);
  const requestId = useRef(0);

  const search = useCallback(
    async (term: string) => {
      const request = ++requestId.current;
      try {
        const result = await invoke<PartNumber[]>("search_part_numbers", { query: term });
        if (request === requestId.current) setResults(result);
      } catch (error) {
        if (request === requestId.current) {
          toast.show(normalizeError(error).message, "error");
        }
      }
    },
    [toast],
  );

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(() => void search(query), 200);
    return () => window.clearTimeout(handle);
  }, [open, query, search]);

  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <Input
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onChange={(event) => {
          const next = event.target.value;
          setQuery(next);
          onChange(next);
          setOpen(true);
        }}
        placeholder="Part number…"
        className="pl-9 font-mono text-xs"
      />
      {open && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {results.map((part) => (
            <button
              key={part.part_number}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onSelect(part);
                setQuery(part.part_number);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span className="font-mono text-xs font-medium text-brand-700 dark:text-brand-300">
                {part.part_number}
              </span>
              <span className="truncate text-slate-600 dark:text-slate-300">{part.name}</span>
              <span className="shrink-0 text-xs tabular-nums text-slate-500">
                {formatCents(part.unit_price_cents)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
