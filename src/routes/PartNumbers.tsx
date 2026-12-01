import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpRight, Hash, Search } from "lucide-react";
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
import { formatCents } from "../lib/money";
import type { PartNumber } from "../lib/types";
import { useSort } from "../lib/useSort";

export function PartNumbers() {
  const toast = useToast();
  const { status } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [parts, setParts] = useState<PartNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(params.get("part") ?? "");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setParts(await invoke<PartNumber[]>("list_part_numbers"));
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
    if (!term) return parts;
    return parts.filter(
      (part) =>
        part.part_number.toLowerCase().includes(term) ||
        part.name.toLowerCase().includes(term),
    );
  }, [parts, search]);

  const { sorted, sort, toggle } = useSort(
    filtered,
    {
      part: (item) => item.part_number,
      name: (item) => item.name.toLowerCase(),
      price: (item) => item.unit_price_cents,
      usage: (item) => item.usage_count,
      status: (item) => (item.active ? "a" : "z"),
    },
    "part",
  );

  return (
    <>
      <PageHeader
        title="Part Numbers"
        description="Every registered part number, with usage across your documents."
        actions={
          <Badge tone="indigo">
            <Hash className="h-3 w-3" /> {parts.length} registered
          </Badge>
        }
      />

      <Card>
        <CardHeader
          title="Registry"
          description="Auto-generated identifiers — read-only and never reused."
        />
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search part number or item name…"
              className="pl-9"
            />
          </div>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <TableSkeleton columns={6} />
          ) : sorted.length === 0 ? (
            <EmptyState
              icon={<Hash className="h-5 w-5" />}
              title={parts.length === 0 ? "No part numbers yet" : "No matching part numbers"}
              description={
                parts.length === 0
                  ? "Create an item on the Items page and its part number will appear here."
                  : "Try a different part number or name."
              }
              action={
                parts.length === 0 ? (
                  <Button onClick={() => navigate("/items")}>Go to Items</Button>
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
                    <SortHeader label="Used in" active={sort.key === "usage"} direction={sort.direction} onClick={() => toggle("usage")} />
                    <SortHeader label="Status" active={sort.key === "status"} direction={sort.direction} onClick={() => toggle("status")} />
                    <th className="px-5 py-3 text-right font-medium">Item</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sorted.map((part) => (
                    <tr
                      key={part.part_number}
                      className="cursor-pointer transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      onClick={() =>
                        navigate(`/items?part=${encodeURIComponent(part.part_number)}`)
                      }
                    >
                      <td className="px-5 py-3.5">
                        <code className="rounded bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                          {part.part_number}
                        </code>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-800 dark:text-slate-100">
                          {part.name}
                        </p>
                        {part.description && (
                          <p className="max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                            {part.description}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums text-slate-700 dark:text-slate-200">
                        {formatCents(part.unit_price_cents)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={part.usage_count > 0 ? "blue" : "slate"}>
                          {part.usage_count} {part.usage_count === 1 ? "document" : "documents"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={part.active ? "green" : "slate"}>
                          {part.active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <ArrowUpRight className="ml-auto h-4 w-4 text-slate-400" />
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
