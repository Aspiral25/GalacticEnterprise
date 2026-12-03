import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { SetupScreen } from "./components/SetupScreen";
import { useApp } from "./lib/app-context";
import { Clients } from "./routes/Clients";
import { Dashboard } from "./routes/Dashboard";
import { DocumentDetail } from "./routes/DocumentDetail";
import { DocumentEditor } from "./routes/DocumentEditor";
import { Documents } from "./routes/Documents";
import { Items } from "./routes/Items";
import { PartNumbers } from "./routes/PartNumbers";
import { Settings } from "./routes/Settings";

function LoadingSplash() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950">
      <div className="flex h-12 w-12 animate-pulse items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white shadow-lg shadow-brand-600/25">
        M
      </div>
      <div className="text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">Connecting to your database…</p>
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-600">
          First launch can take up to a minute if Neon is waking up.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const { status, loading } = useApp();

  if (loading || !status) return <LoadingSplash />;
  if (!status.configured) return <SetupScreen />;
  if (!status.connected) return <LoadingSplash />;

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/documents/new" element={<DocumentEditor />} />
        <Route path="/documents/:id/edit" element={<DocumentEditor />} />
        <Route path="/documents/:id" element={<DocumentDetail />} />
        <Route path="/clients" element={<Clients />} />
        <Route path="/items" element={<Items />} />
        <Route path="/part-numbers" element={<PartNumbers />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
