import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { ThemeProvider } from "./components/ThemeProvider";
import { ToastProvider } from "./components/ToastProvider";
import { logFrontendError } from "./lib/diagnostics";
import { AppProvider } from "./lib/app-context";
import { check } from "@tauri-apps/plugin-updater";
import "./index.css";

window.addEventListener("error", (event) => {
  logFrontendError("window error", event.message);
});
window.addEventListener("unhandledrejection", (event) => {
  logFrontendError("unhandled rejection", event.reason);
});

// Check for updates on startup
check().then((update) => {
  if (update) {
    console.log("Update available:", update.version);
    update.downloadAndInstall().catch((err: Error) => {
      console.error("Update install failed:", err);
    });
  }
}).catch((err: Error) => {
  console.error("Update check failed:", err);
});

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <ToastProvider>
      <AppProvider>
        <HashRouter>
          <App />
        </HashRouter>
      </AppProvider>
    </ToastProvider>
  </ThemeProvider>,
);
