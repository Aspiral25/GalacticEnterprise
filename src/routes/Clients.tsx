import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Archive, ArchiveRestore, Pencil, Search, UserPlus, Users } from "lucide-react";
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
import type { Client, ClientInput } from "../lib/types";
import { cn } from "../lib/utils";
import { useSort } from "../lib/useSort";

const emptyDraft: ClientInput = {
  name: "",
  company: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
};

export function Clients() {
  const toast = useToast();
  const { status } = useApp();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [draft, setDraft] = useState<ClientInput>(emptyDraft);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setClients(await invoke<Client[]>("list_clients"));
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
    return clients.filter((client) => {
      if (!showArchived && client.archived) return false;
      if (!term) return true;
      return [client.name, client.company, client.email, client.phone].some((value) =>
        value?.toLowerCase().includes(term),
      );
    });
  }, [clients, search, showArchived]);

  const { sorted, sort, toggle } = useSort(
    filtered,
    {
      name: (client) => client.name.toLowerCase(),
      email: (client) => (client.email ?? "").toLowerCase(),
      phone: (client) => (client.phone ?? "").toLowerCase(),
      status: (client) => (client.archived ? "z" : "a"),
    },
    "name",
  );

  function openCreate() {
    setEditing(null);
    setDraft(emptyDraft);
    setDrawerOpen(true);
  }

  function openEdit(client: Client) {
    setEditing(client);
    setDraft({
      name: client.name,
      company: client.company ?? "",
      email: client.email ?? "",
      phone: client.phone ?? "",
      address: client.address ?? "",
      notes: client.notes ?? "",
    });
    setDrawerOpen(true);
  }

  async function handleSave() {
    if (!draft.name.trim()) {
      toast.show("Client name is required", "error");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await invoke("update_client", { id: editing.id, input: draft });
        toast.show("Client updated");
      } else {
        await invoke("create_client", { input: draft });
        toast.show("Client created");
      }
      setDrawerOpen(false);
      await load();
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(client: Client) {
    try {
      await invoke("set_client_archived", { id: client.id, archived: !client.archived });
      toast.show(client.archived ? "Client restored" : "Client archived");
      await load();
    } catch (error) {
      toast.show(normalizeError(error).message, "error");
    }
  }

  return (
    <>
      <PageHeader
        title="Clients"
        description="Contact details used across your quotations, invoices and receipts."
        actions={
          <Button onClick={openCreate}>
            <UserPlus className="h-4 w-4" /> New client
          </Button>
        }
      />

      <Card>
        <CardHeader
          title="Client directory"
          description={`${filtered.length} of ${clients.length} clients`}
          action={
            <Badge tone={clients.length ? "green" : "slate"}>
              <Users className="h-3 w-3" /> {clients.length} total
            </Badge>
          }
        />
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, company, email or phone…"
              className="pl-9"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(event) => setShowArchived(event.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            Show archived
          </label>
        </div>

        <CardContent className="p-0">
          {loading ? (
            <TableSkeleton columns={5} />
          ) : sorted.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={clients.length === 0 ? "No clients yet" : "No matching clients"}
              description={
                clients.length === 0
                  ? "Add your first client to start creating documents."
                  : "Try a different search term."
              }
              action={
                clients.length === 0 ? (
                  <Button onClick={openCreate}>
                    <UserPlus className="h-4 w-4" /> Add client
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <SortHeader label="Name" active={sort.key === "name"} direction={sort.direction} onClick={() => toggle("name")} />
                    <SortHeader label="Contact" active={sort.key === "email"} direction={sort.direction} onClick={() => toggle("email")} />
                    <SortHeader label="Phone" active={sort.key === "phone"} direction={sort.direction} onClick={() => toggle("phone")} />
                    <SortHeader label="Status" active={sort.key === "status"} direction={sort.direction} onClick={() => toggle("status")} />
                    <th className="px-5 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sorted.map((client) => (
                    <tr
                      key={client.id}
                      className={cn(
                        "transition hover:bg-slate-50 dark:hover:bg-slate-800/60",
                        client.archived && "opacity-60",
                      )}
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-800 dark:text-slate-100">
                          {client.name}
                        </p>
                        {client.company && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {client.company}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {client.email || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                        {client.phone || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={client.archived ? "slate" : "green"}>
                          {client.archived ? "Archived" : "Active"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(client)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Edit client"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleArchive(client)}
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title={client.archived ? "Restore client" : "Archive client"}
                          >
                            {client.archived ? (
                              <ArchiveRestore className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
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

      <Drawer
        open={drawerOpen}
        title={editing ? "Edit client" : "New client"}
        description="Details appear on documents created for this client."
        onClose={() => setDrawerOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDrawerOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void handleSave()} loading={saving}>
              {editing ? "Save changes" : "Create client"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Name *">
            <Input
              value={draft.name ?? ""}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              placeholder="Client or company name"
              autoFocus
            />
          </Field>
          <Field label="Company">
            <Input
              value={draft.company ?? ""}
              onChange={(event) => setDraft({ ...draft, company: event.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email">
              <Input
                type="email"
                value={draft.email ?? ""}
                onChange={(event) => setDraft({ ...draft, email: event.target.value })}
              />
            </Field>
            <Field label="Phone">
              <Input
                value={draft.phone ?? ""}
                onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Address">
            <textarea
              value={draft.address ?? ""}
              onChange={(event) => setDraft({ ...draft, address: event.target.value })}
              rows={3}
              className="input-base resize-none"
            />
          </Field>
          <Field label="Notes">
            <textarea
              value={draft.notes ?? ""}
              onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
              rows={3}
              className="input-base resize-none"
            />
          </Field>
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
