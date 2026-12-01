import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Info,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useApp } from "../lib/app-context";
import { invoke, normalizeError } from "../lib/invoke";
import type { ConnectionTest } from "../lib/types";
import { Badge, Button, Card, CardContent, CardHeader, Input } from "./ui";

export function SetupScreen() {
  const { status, refresh } = useApp();
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [test, setTest] = useState<ConnectionTest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [logPath, setLogPath] = useState("");

  useEffect(() => {
    invoke<string>("get_log_path").then(setLogPath).catch(() => undefined);
  }, []);

  async function copyDetails() {
    const text = status?.message ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setError(null);
    setTest(null);
    try {
      const result = await invoke<ConnectionTest>("test_connection", {
        connectionString: value.trim(),
      });
      setTest(result);
    } catch (err) {
      setError(normalizeError(err).message);
    } finally {
      setTesting(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      await invoke("save_connection", { connectionString: value.trim() });
      await refresh();
    } catch (err) {
      setError(normalizeError(err).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-slate-50 via-white to-brand-50 px-6 py-12 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <div className="w-full max-w-2xl">
        <div className="mb-8 flex items-center justify-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white shadow-lg shadow-brand-600/25">
            G
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              GalacticEnterprise
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Quotations · Invoices · Receipts
            </p>
          </div>
        </div>

        {status?.message && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">Database connection issue</p>
                <p className="mt-0.5 text-xs opacity-90">
                  The app could not reach Neon on startup. Your saved connection is still stored —
                  retry, or paste the connection string again below.
                </p>
                <pre className="mt-2 max-h-32 overflow-auto rounded-lg bg-white/70 p-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all text-amber-900 dark:bg-slate-900/60 dark:text-amber-200">
                  {status.message}
                </pre>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void refresh()}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-amber-50 dark:border-amber-500/40 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    Retry connection
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyDetails()}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium hover:bg-amber-50 dark:border-amber-500/40 dark:bg-slate-900 dark:hover:bg-slate-800"
                  >
                    {copied ? "Copied" : "Copy details"}
                  </button>
                </div>
                {logPath && (
                  <p className="mt-2 text-[11px] opacity-80">
                    Full diagnostics are written to: <code className="break-all">{logPath}</code>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <Card>
          <CardHeader
            title="Connect your database"
            description="Enter your Neon PostgreSQL connection string to finish setting up the app."
            action={<Badge tone="indigo">One-time setup</Badge>}
          />
          <CardContent className="space-y-5">
            <div>
              <label
                htmlFor="connection-string"
                className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Connection string
              </label>
              <div className="relative">
                <Input
                  id="connection-string"
                  type={visible ? "text" : "password"}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder="postgresql://user:password@ep-xxx.region.aws.neon.tech/dbname?sslmode=require"
                  value={value}
                  onChange={(event) => {
                    setValue(event.target.value);
                    setTest(null);
                  }}
                  className="pr-11 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setVisible((current) => !current)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={visible ? "Hide connection string" : "Show connection string"}
                >
                  {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Stored securely in your operating system's credential store — never in the app
                files.
              </p>
            </div>

            {test && (
              <div
                className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
                  test.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                    : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                }`}
              >
                {test.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <p className="font-medium">{test.message}</p>
                  {test.ok && (
                    <p className="mt-0.5 font-mono text-xs opacity-90">
                      {test.username}@{test.host}:{test.port} / {test.database}
                    </p>
                  )}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={handleSave} disabled={!value.trim()} loading={saving}>
                Save &amp; continue <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="secondary"
                onClick={handleTest}
                disabled={!value.trim()}
                loading={testing}
              >
                <Database className="h-4 w-4" /> Test connection
              </Button>
            </div>

            <div className="rounded-lg bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              <p className="mb-1.5 flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                <ShieldCheck className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                Where to find this
              </p>
              <p>
                In Neon, open your project → <strong>Dashboard</strong> → connection details →
                copy the <em>Connection string</em>. It should include your password and
                <code className="mx-1 rounded bg-white px-1 py-0.5 dark:bg-slate-900">
                  sslmode=require
                </code>
                . The app will create all required tables automatically on first connect.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
