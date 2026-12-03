# GalacticEnterprise

Professional quotation, invoicing and receipt system built with **Tauri 2**, a **React + TypeScript** UI and **Neon PostgreSQL**.

See [DRAFT.md](./DRAFT.md) for the full product design and implementation phases.

## Phases 1–4 — what is included

- Tauri 2 desktop app shell with a polished, responsive React/Tailwind UI (light + dark themes).
- First-run setup screen for the Neon connection string, stored in the **OS credential store** (Windows Credential Manager / macOS Keychain / libsecret).
- Connection test, automatic database migration and connection status in the sidebar and Settings.
- Complete database schema: business profile, clients, items with auto-generated part numbers, documents with quotation → invoice → receipt links, lines, payments, sequences, dashboard views and audit log.
- **Phase 2:** full Clients and Items CRUD, searchable client directory, item catalogue with auto-generated read-only part numbers, Part Numbers registry with usage counts, editable business profile with PNG logo upload, toasts and reusable drawer/modal UI.
- **Phase 3:** live dashboard (KPIs, conversion pipeline, awaiting lists, recent documents), document list with filters, full document editor with part-number dropdown and per-document currency selection (defaults to MYR), linked document detail view, manual creation, quotation → invoice → receipt conversion, duplication, status changes and printing.
- **Phase 4:** branded A4 PDF templates for all three document types with your logo and business profile, native save dialog and download from the document detail page or documents list. The PDF library is lazy-loaded so startup stays fast.
- **Simplified workflow:** every document uses just three statuses — **Created → Converted → Closed**. Quotations convert to invoices, invoices convert to receipts, and any document can be closed early. Manual creation still works at any step.

## Requirements

- Rust 1.80+ (with the MSVC toolchain on Windows)
- Node.js 20+
- WebView2 (pre-installed on Windows 11)
- A Neon PostgreSQL connection string

## Run in development

```bash
npm install
npm start
```

`npm start` rebuilds the frontend and Rust binary, then launches the app directly — the window appears in under a second.

For day-to-day launching when you haven't changed code, use `npm run launch` (skips the frontend rebuild). Use `npm run tauri:dev` only when you need hot reload; its internal dev server adds ~25 seconds of startup overhead.

On first launch, paste your Neon connection string (`postgresql://…`), click **Test connection** (optional) then **Save & continue**. The app creates all tables automatically.

Startup is non-blocking: the window and navigation appear immediately and the database connects in the background (shown as "Connecting…" in the sidebar). Neon's free tier can take 20–30 seconds to wake from suspension; with a 180-second timeout the app waits long enough for the connection to establish.

## Build & test

```bash
npm test            # unit tests (money helpers, status helpers)
npm run build       # type-check + production frontend bundle
npm run tauri build # release build + Windows installers
```

Installers are written to `src-tauri/target/release/bundle/`:
- `msi/GalacticEnterprise_0.1.0_x64_en-US.msi`
- `nsis/GalacticEnterprise_0.1.0_x64-setup.exe`

## Keyboard shortcuts

`Ctrl/Cmd+N` new quotation · `Ctrl/Cmd+K` focus search · `Ctrl/Cmd+1…6` sidebar sections · `Ctrl/Cmd+Shift+L` theme · `?` shortcut help · `Esc` close panel.

## Useful commands

```bash
cargo check          # from src-tauri/
npm run build        # type-check + production frontend bundle
python scripts/make_icons.py   # regenerate app icons
```

## Project layout

```
src/                     React frontend
  components/            UI primitives, setup screen, app shell
  lib/                   Tauri invoke wrapper, app context, types
  routes/                Dashboard, Documents, Clients, Items, Part Numbers, Settings
src-tauri/               Rust core
  src/commands/          Tauri commands (settings, system)
  src/db/migrations/     Postgres schema migrations
  src/services/          Config + OS keychain helpers
  src/state.rs           App state (pool + config)
```
