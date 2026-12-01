import { useEffect, useState, type ChangeEvent, type ReactNode } from "react";
import {
  Building2,
  CircleCheck,
  Database,
  Hash,
  ImagePlus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useApp } from "../lib/app-context";
import { invoke, normalizeError } from "../lib/invoke";
import type { BusinessProfile, BusinessProfileInput, ConnectionInfo } from "../lib/types";
import { useToast } from "../components/ToastProvider";
import { Badge, Button, Card, CardContent, CardHeader, Input, PageHeader } from "../components/ui";

const emptyProfile: BusinessProfileInput = {
  name: "",
  address_line1: "",
  address_line2: "",
  city: "",
  region: "",
  postal_code: "",
  country: "",
  phone: "",
  email: "",
  website: "",
  default_terms: "",
};

export function Settings() {
  const { status, clearConnection } = useApp();
  const toast = useToast();
  const [info, setInfo] = useState<ConnectionInfo | null>(null);
  const [prefix, setPrefix] = useState("MNY");
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [draft, setDraft] = useState<BusinessProfileInput>(emptyProfile);
  const [logo, setLogo] = useState<string | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefix, setSavingPrefix] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!status?.connected) return;
    invoke<ConnectionInfo>("get_connection_info").then(setInfo).catch((err) => {
      setError(normalizeError(err).message);
    });
    invoke<string>("get_part_number_prefix").then(setPrefix).catch(() => undefined);
    invoke<BusinessProfile>("get_business_profile")
      .then((value) => {
        setProfile(value);
        setDraft({
          name: value.name,
          address_line1: value.address_line1 ?? "",
          address_line2: value.address_line2 ?? "",
          city: value.city ?? "",
          region: value.region ?? "",
          postal_code: value.postal_code ?? "",
          country: value.country ?? "",
          phone: value.phone ?? "",
          email: value.email ?? "",
          website: value.website ?? "",
          default_terms: value.default_terms ?? "",
        });
        setLogo(value.logo_data_url);
        setProfileLoaded(true);
      })
      .catch((err) => toast.show(normalizeError(err).message, "error"));
  }, [toast, status?.connected]);

  async function handleReconnect() {
    if (!window.confirm("Disconnect this database and re-run setup?")) return;
    try {
      await clearConnection();
    } catch (err) {
      setError(normalizeError(err).message);
    }
  }

  function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.show("Logo must be smaller than 2 MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogo(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function handleSaveProfile() {
    if (!profileLoaded) {
      toast.show("Wait for the profile to finish loading", "error");
      return;
    }
    if (!draft.name?.trim()) {
      toast.show("Business name is required", "error");
      return;
    }
    setSavingProfile(true);
    try {
      const saved = await invoke<BusinessProfile>("save_business_profile", {
        input: { ...draft, logo_data_url: logo },
      });
      setProfile(saved);
      setLogo(saved.logo_data_url);
      toast.show("Business profile saved");
    } catch (err) {
      toast.show(normalizeError(err).message, "error");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePrefix() {
    const value = prefix.trim().toUpperCase();
    if (!value) {
      toast.show("Enter a part-number prefix", "error");
      return;
    }
    setSavingPrefix(true);
    try {
      const saved = await invoke<string>("set_part_number_prefix", { prefix: value });
      setPrefix(saved);
      toast.show("Part-number prefix updated");
    } catch (err) {
      toast.show(normalizeError(err).message, "error");
    } finally {
      setSavingPrefix(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Settings"
        description="Business profile, numbering and database connection."
      />

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Database connection"
            description="Neon PostgreSQL · stored in the OS credential store"
            action={
              <Badge tone={status?.connected ? "green" : "blue"}>
                {status?.connected ? <CircleCheck className="h-3 w-3" /> : null}
                {status?.connected ? "Connected" : "Connecting…"}
              </Badge>
            }
          />
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Host</p>
                <p className="mt-1 truncate font-medium text-slate-700 dark:text-slate-200">
                  {info ? `${info.host}:${info.port}` : "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Database</p>
                <p className="mt-1 truncate font-medium text-slate-700 dark:text-slate-200">
                  {info?.database || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">User</p>
                <p className="mt-1 truncate font-medium text-slate-700 dark:text-slate-200">
                  {info?.username || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Password</p>
                <p className="mt-1 font-medium text-slate-700 dark:text-slate-200">••••••••</p>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Database className="h-4 w-4" /> Schema version is checked on startup
              </p>
              <Button variant="secondary" onClick={handleReconnect}>
                <RefreshCw className="h-4 w-4" /> Change
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Document numbering"
            description="Numbers are assigned automatically and never reused."
            action={<Badge tone="indigo">Automatic</Badge>}
          />
          <CardContent className="space-y-4">
            <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-800/60">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">Quotation</span>
                <code className="text-slate-700 dark:text-slate-200">QUO-2026-0001</code>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">Invoice</span>
                <code className="text-slate-700 dark:text-slate-200">INV-2026-0001</code>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">Receipt</span>
                <code className="text-slate-700 dark:text-slate-200">RCP-2026-0001</code>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-3 dark:border-slate-700">
              <span className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                <Hash className="h-4 w-4" /> Part number prefix
              </span>
              <div className="flex items-center gap-2">
                <Input
                  value={prefix}
                  onChange={(event) => setPrefix(event.target.value.toUpperCase())}
                  maxLength={10}
                  className="w-28 font-mono text-sm uppercase"
                  aria-label="Part number prefix"
                />
                <code className="text-sm text-slate-700 dark:text-slate-200">{prefix}-00001</code>
                <Button
                  variant="secondary"
                  onClick={() => void handleSavePrefix()}
                  loading={savingPrefix}
                >
                  Save
                </Button>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Applies to newly created items. Existing part numbers keep their prefix.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Business profile"
          description="Appears in the header of every quotation, invoice and receipt."
          action={
            <Badge tone={profile?.name ? "green" : "slate"}>
              {profile?.name ? "Configured" : "Not configured"}
            </Badge>
          }
        />
        <CardContent>
          <div className="flex flex-wrap items-start gap-5">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-800">
              {logo ? (
                <img src={logo} alt="Business logo" className="h-full w-full object-contain" />
              ) : (
                <Building2 className="h-8 w-8 text-slate-300 dark:text-slate-600" />
              )}
            </div>
            <div className="space-y-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <ImagePlus className="h-4 w-4" /> Upload logo (PNG)
                <input
                  type="file"
                  accept="image/png"
                  onChange={handleLogo}
                  className="hidden"
                />
              </label>
              {logo && (
                <button
                  type="button"
                  onClick={() => setLogo(null)}
                  className="ml-2 inline-flex items-center gap-1.5 text-sm text-red-600 hover:underline dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove logo
                </button>
              )}
              <p className="text-xs text-slate-500 dark:text-slate-400">Maximum 2 MB · PNG recommended</p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="Business name *">
              <Input
                value={draft.name ?? ""}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                placeholder="Your business name"
              />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                value={draft.email ?? ""}
                onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                placeholder="hello@yourbusiness.com"
              />
            </Field>
            <Field label="Phone">
              <Input
                value={draft.phone ?? ""}
                onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
                placeholder="+000 000 000"
              />
            </Field>
            <Field label="Website">
              <Input
                value={draft.website ?? ""}
                onChange={(event) => setDraft({ ...draft, website: event.target.value })}
                placeholder="yourbusiness.com"
              />
            </Field>
            <Field label="Address line 1">
              <Input
                value={draft.address_line1 ?? ""}
                onChange={(event) => setDraft({ ...draft, address_line1: event.target.value })}
              />
            </Field>
            <Field label="Address line 2">
              <Input
                value={draft.address_line2 ?? ""}
                onChange={(event) => setDraft({ ...draft, address_line2: event.target.value })}
              />
            </Field>
            <Field label="City">
              <Input
                value={draft.city ?? ""}
                onChange={(event) => setDraft({ ...draft, city: event.target.value })}
              />
            </Field>
            <Field label="Region / State">
              <Input
                value={draft.region ?? ""}
                onChange={(event) => setDraft({ ...draft, region: event.target.value })}
              />
            </Field>
            <Field label="Postal code">
              <Input
                value={draft.postal_code ?? ""}
                onChange={(event) => setDraft({ ...draft, postal_code: event.target.value })}
              />
            </Field>
            <Field label="Country">
              <Input
                value={draft.country ?? ""}
                onChange={(event) => setDraft({ ...draft, country: event.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Default terms & conditions">
                <textarea
                  value={draft.default_terms ?? ""}
                  onChange={(event) => setDraft({ ...draft, default_terms: event.target.value })}
                  rows={3}
                  className="input-base resize-none"
                  placeholder="Payment due within 14 days…"
                />
              </Field>
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              onClick={() => void handleSaveProfile()}
              loading={savingProfile}
              disabled={!profileLoaded}
              title={profileLoaded ? undefined : "Loading profile…"}
            >
              {profileLoaded ? "Save business profile" : "Loading profile…"}
            </Button>
          </div>
        </CardContent>
      </Card>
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
