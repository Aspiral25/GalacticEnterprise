import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  CircleCheck,
  CircleDot,
  CircleHelp,
  FileText,
  Hash,
  LayoutDashboard,
  Moon,
  Package,
  Search,
  Settings,
  Sun,
  Users,
} from "lucide-react";
import { useApp } from "../../lib/app-context";
import { invoke } from "../../lib/invoke";
import type { AppInfo } from "../../lib/types";
import { cn } from "../../lib/utils";
import { useTheme } from "../ThemeProvider";
import { Badge, Button } from "../ui";
import { Drawer } from "../Drawer";
import { UpdateIndicator } from "../UpdateIndicator";

const navigation = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/documents", label: "Documents", icon: FileText },
  { to: "/clients", label: "Clients", icon: Users },
  { to: "/items", label: "Items", icon: Package },
  { to: "/part-numbers", label: "Part Numbers", icon: Hash },
  { to: "/settings", label: "Settings", icon: Settings },
];

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/documents": "Documents",
  "/clients": "Clients",
  "/items": "Items",
  "/part-numbers": "Part Numbers",
  "/settings": "Settings",
};

export function AppShell() {
  const { status, refresh } = useApp();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    invoke<AppInfo>("app_info").then(setAppInfo).catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const modifier = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (modifier && key === "n") {
        event.preventDefault();
        navigate("/documents/new?kind=quotation");
      } else if (modifier && key === "k") {
        event.preventDefault();
        document.getElementById("global-search")?.focus();
      } else if (modifier && key === "l" && event.shiftKey) {
        event.preventDefault();
        toggleTheme();
      } else if (modifier && /^[1-6]$/.test(key)) {
        event.preventDefault();
        navigate(navigation[Number(key) - 1].to);
      } else if (event.key === "?" && !typing) {
        event.preventDefault();
        setShowHelp(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, toggleTheme]);

  const pageTitle = titles[location.pathname] ?? "GalacticEnterprise";

  return (
    <div className="flex h-full min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5 dark:border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white shadow-sm">
            G
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              GalacticEnterprise
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Business documents</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Workspace
          </p>
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                    isActive
                      ? "bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100",
                  )
                }
              >
                <Icon className="h-[18px] w-[18px]" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          <div className="mb-3 flex items-center gap-2">
            {status?.connected ? (
              <Badge tone="green">
                <CircleCheck className="h-3 w-3" /> Connected
              </Badge>
            ) : status?.configured ? (
              <Badge tone="blue">
                <CircleDot className="h-3 w-3 animate-pulse" /> Connecting…
              </Badge>
            ) : (
              <Badge tone="amber">
                <CircleDot className="h-3 w-3" /> Offline
              </Badge>
            )}
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            {appInfo ? `v${appInfo.version}` : "Loading…"} · Neon PostgreSQL
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {pageTitle}
            </h2>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-xs text-slate-400 dark:text-slate-500">Overview</span>
          </div>

            <div className="flex items-center gap-3">
              <UpdateIndicator />
              <div className="relative hidden lg:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="global-search"
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && searchTerm.trim()) {
                    navigate(`/documents?q=${encodeURIComponent(searchTerm.trim())}`);
                  }
                }}
                placeholder="Search documents…  (Ctrl+K)"
                className="w-72 rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-700 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
            >
              <CircleHelp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-hidden px-7 py-7">
          <div className="mx-auto flex w-full max-w-[1400px] min-h-0 flex-1 flex-col">
            {status?.message && (
              <div className="mb-4 shrink-0 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">Database connection issue</p>
                    <pre className="mt-1 max-h-24 overflow-auto font-mono text-[11px] whitespace-pre-wrap break-all">
                      {status.message}
                    </pre>
                  </div>
                  <Button variant="secondary" onClick={() => void refresh()}>
                    Retry
                  </Button>
                </div>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Outlet />
            </div>
          </div>
        </main>
      </div>

      <Drawer
        open={showHelp}
        title="Keyboard shortcuts"
        description="Move around without touching the mouse."
        onClose={() => setShowHelp(false)}
      >
        <div className="space-y-1 text-sm">
          {[
            ["Ctrl / Cmd + N", "New quotation"],
            ["Ctrl / Cmd + K", "Focus search"],
            ["Ctrl / Cmd + 1–6", "Go to a sidebar section"],
            ["Ctrl / Cmd + Shift + L", "Toggle light / dark theme"],
            ["?", "Show this help"],
            ["Esc", "Close a panel"],
          ].map(([keys, description]) => (
            <div
              key={keys}
              className="flex items-center justify-between gap-4 rounded-lg px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <span className="text-slate-600 dark:text-slate-300">{description}</span>
              <kbd className="rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {keys}
              </kbd>
            </div>
          ))}
        </div>
      </Drawer>
    </div>
  );
}
