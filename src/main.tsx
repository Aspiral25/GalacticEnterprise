import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { ThemeProvider } from "./components/ThemeProvider";
import { ToastProvider } from "./components/ToastProvider";
import { logFrontendError } from "./lib/diagnostics";
import { AppProvider } from "./lib/app-context";
import { checkAndUpdate } from "@tauri-apps/plugin-updater";
import "./index.css";

window.addEventListener("error", (event) => {
  logFrontendError("window error", event.message);
});
window.addEventListener("unhandledrejection", (event) => {
  logFrontendError("unhandled rejection", event.reason);
});

// Check for updates on startup
checkAndUpdate().then((result) => {
  if (result) {
    console.log("Update applied:", result.manifest.version);
  }
}).catch((err) => {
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
