import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { LockKeyhole, Pencil, Package, Plus, Search } from "lucide-react";
import { Drawer } from "../components/Drawer";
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
  PageHeader,
  SortHeader,
  TableSkeleton,
} from "../components/ui";
import { invoke, normalizeError } from "../lib/invoke";
import { formatCents, formatCentsInput, toCents } from "../lib/money";
import type { Item } from "../lib/types";
import { cn } from "../lib/utils";
import { useSort } from "../lib/useSort";

interface ItemDraft {
  name: string;
  description: string;
  price: string;
  unit: string;
  active: boolean;
}

const emptyDraft: ItemDraft = {
  name: "",
  description: "",
  price: "0.00",
  unit: "pcs",
  active: true,
};

export function Items() {
  const toast = useToast();
  const { status } = useApp();
  const [params] = useSearchParams();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(params.get("part") ?? "");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [draft, setDraft] = useState<ItemDraft>(emptyDraft);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await invoke<Item[]>("list_items"));
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!status?.connected) return;
    void load();
  }, [load, status?.connected]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (item) =>
        item.part_number.toLowerCase().includes(term) ||
        item.name.toLowerCase().includes(term),
    );
  }, [items, search]);

  const { sorted, sort, toggle } = useSort(
    filtered,
    {
      part: (item) => item.part_number,
      name: (item) => item.name.toLowerCase(),
      price: (item) => item.unit_price_cents,
      status: (item) => (item.active ? "a" : "z"),
    },
    "part",
  );

  function openCreate() {
    setEditing(null);
    setDraft(emptyDraft);
    setDrawerOpen(true);
  }

  function openEdit(item: Item) {
    setEditing(item);
    setDraft({
      name: item.name,
      description: item.description ?? "",
      price: formatCentsInput(item.unit_price_cents),
      unit: item.unit,
      active: item.active,
    });
    setDrawerOpen(true);
  }

  async function handleSave() {
    const cents = toCents(draft.price);
    if (!draft.name.trim()) {
      toast.show("Item name is required", "error");
      return;
    }
    if (Number.isNaN(cents)) {
      toast.show("Enter a valid price (e.g. 125.50)", "error");
      return;
    }

    const input = {
      name: draft.name.trim(),
      description: draft.description || null,
      unit_price_cents: cents,
      unit: draft.unit.trim() || "pcs",
      active: draft.active,
    };

    setSaving(true);
    try {
      if (editing) {
        await invoke("update_item", { id: editing.id, input });
        toast.show("Item updated");
      } else {
        const created = await invoke<Item>("create_item", { input });
        toast.show(`Item created · ${created.part_number}`);
      }
      setDrawerOpen(false);
      await load();
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item: Item) {
    try {
      await invoke("set_item_active", { id: item.id, active: !item.active });
      await load();
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Items"
        description="Products and services with auto-generated part numbers."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> New item
          </Button>
        }
      />

      <Card>
        <CardHeader
          title="Catalogue"
          description={`${filtered.length} of ${items.length} items`}
          action={
            <Badge tone="indigo">
              <LockKeyhole className="h-3 w-3" /> Part numbers auto-generated
            </Badge>
          }
        />
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by part number or name…"
              className="pl-9"
            />
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <TableSkeleton columns={6} />
          ) : sorted.length === 0 ? (
            <EmptyState
              icon={<Package className="h-5 w-5" />}
              title={items.length === 0 ? "No items yet" : "No matching items"}
              description={
                items.length === 0
                  ? "Add an item and a part number will be assigned automatically."
                  : "Try a different part number or name."
              }
              action={
                items.length === 0 ? (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Add item
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <SortHeader label="Part number" active={sort.key === "part"} direction={sort.direction} onClick={() => toggle("part")} />
                    <SortHeader label="Item" active={sort.key === "name"} direction={sort.direction} onClick={() => toggle("name")} />
                    <SortHeader label="Unit price" active={sort.key === "price"} direction={sort.direction} onClick={() => toggle("price")} />
                    <th className="px-5 py-3 font-medium">Unit</th>
                    <SortHeader label="Status" active={sort.key === "status"} direction={sort.direction} onClick={() => toggle("status")} />
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sorted.map((item) => (
                    <tr
                      key={item.id}
                      className={cn(
                        "transition hover:bg-slate-50 dark:hover:bg-slate-800/60",
                        !item.active && "opacity-60",
                      )}
                    >
                      <td className="px-5 py-3.5">
                        <code className="rounded bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                          {item.part_number}
                        </code>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-800 dark:text-slate-100">{item.name}</p>
                        {item.description && (
                          <p className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums text-slate-700 dark:text-slate-200">
                        {formatCents(item.unit_price_cents)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">{item.unit}</td>
                      <td className="px-5 py-3.5">
                        <button type="button" onClick={() => void toggleActive(item)} title="Toggle active">
                          <Badge tone={item.active ? "green" : "slate"}>
                            {item.active ? "Active" : "Inactive"}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Edit item"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Drawer
        open={drawerOpen}
        title={editing ? "Edit item" : "New item"}
        description="Part numbers are assigned automatically and cannot be changed."
        onClose={() => setDrawerOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleSave()} loading={saving}>
              {editing ? "Save changes" : "Create item"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Part number">
            <div className="relative">
              <Input
                value={editing?.part_number ?? ""}
                placeholder="Assigned automatically on save"
                disabled
                className="font-mono pr-10"
              />
              <LockKeyhole className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
            {!editing && (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Leave this to the system — the next number is generated when you save.
              </p>
            )}
          </Field>
          <Field label="Name *">
            <Input
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              placeholder="Product or service name"
              autoFocus
            />
          </Field>
          <Field label="Description">
            <textarea
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              rows={3}
              className="input-base resize-none"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Unit price *">
              <Input
                inputMode="decimal"
                value={draft.price}
                onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                placeholder="0.00"
              />
            </Field>
            <Field label="Unit">
              <Input
                value={draft.unit}
                onChange={(event) => setDraft({ ...draft, unit: event.target.value })}
              />
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={draft.active}
              onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Active — available in the part-number dropdown
          </label>
        </div>
      </Drawer>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
      </label>
      {children}
    </div>
  );
}
