<p align="center">
  <h1 align="center">GalacticEnterprise</h1>
  <p align="center">
    Professional quotation, invoicing and receipt system built with <strong>Tauri 2</strong>, <strong>React + TypeScript</strong> and <strong>Neon PostgreSQL</strong>.
  </p>

  <p align="center">
    <a href="https://github.com/nsdotmy/GalacticEnterprise/stargazers"><img src="https://img.shields.io/github/stars/nsdotmy/GalacticEnterprise?style=for-the-badge&logo=github&color=ff9900" alt="GitHub stars"/></a>
    <a href="https://github.com/nsdotmy/GalacticEnterprise/issues"><img src="https://img.shields.io/github/issues/nsdotmy/GalacticEnterprise?style=for-the-badge&logo=github&color=ff0000" alt="GitHub issues"/></a>
    <a href="https://github.com/nsdotmy/GalacticEnterprise/forks"><img src="https://img.shields.io/github/forks/nsdotmy/GalacticEnterprise?style=for-the-badge&logo=github&color=4f4fff" alt="GitHub forks"/></a>
    <a href="https://github.com/nsdotmy/GalacticEnterprise/releases/latest"><img src="https://img.shields.io/github/v/release/nsdotmy/GalacticEnterprise?style=for-the-badge&logo=github&color=green" alt="Latest release"/></a>
    <a href="https://github.com/nsdotmy/GalacticEnterprise/actions"><img src="https://img.shields.io/github/actions/workflow/status/nsdotmy/GalacticEnterprise/release.yml?style=for-the-badge&logo=github-actions&color=blue" alt="Build status"/></a>
    <a href="https://ko-fi.com/nsdotmy"><img src="https://img.shields.io/badge/Support%20me-Ko--fi-red?style=for-the-badge&logo=ko-fi&color=red" alt="Support me on Ko-fi"/></a>
  </p>

  <p align="center">
    <img src="https://cdn.simpleicons.org/rust" alt="Rust" width="32" height="32" />
    <img src="https://cdn.simpleicons.org/react" alt="React" width="32" height="32" />
    <img src="https://cdn.simpleicons.org/typescript" alt="TypeScript" width="32" height="32" />
    <img src="https://cdn.simpleicons.org/tailwindcss" alt="Tailwind CSS" width="32" height="32" />
    <img src="https://cdn.simpleicons.org/postgresql" alt="PostgreSQL" width="32" height="32" />
    <img src="https://cdn.simpleicons.org/neon" alt="Neon" width="32" height="32" />
  </p>
</p>

---

## Table of Contents

- [About](#about)
- [Features by Phase](#features-by-phase)
- [Requirements](#requirements)
- [Quick Start](#quick-start)
- [First Launch](#first-launch)
- [Build & Release](#build--release)
- [Auto-Updates](#auto-updates)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Useful Commands](#useful-commands)
- [Project Layout](#project-layout)
- [License](#license)

---

## About

GalacticEnterprise is a professional desktop application for managing quotations, invoices and receipts. It runs as a **Tauri 2** desktop shell with a polished **React + TypeScript** UI (light/dark themes) backed by a **Neon PostgreSQL** database stored in your cloud.

Every document follows a simplified three-status workflow: **Created → Converted → Closed**.

| Capability | Tech |
| --- | --- |
| Desktop shell | Tauri 2 (Rust) |
| Frontend | React + TypeScript, Tailwind CSS |
| Database | Neon PostgreSQL |
| Credential storage | OS credential store (Windows Credential Manager / macOS Keychain / libsecret) |
| PDF generation | Branded A4 templates (lazy-loaded) |

> See [DRAFT.md](./DRAFT.md) for the full product design and implementation phases.

---

## Features by Phase

### Phases 1–4 (included)

- **Tauri 2 desktop app shell** with a responsive React/Tailwind UI (light + dark themes).
- **First-run setup screen** for the Neon connection string, stored securely in the **OS credential store** (Windows Credential Manager / macOS Keychain / libsecret).
- **Connection test**, automatic database migration, and connection status in the sidebar and Settings.
- **Complete database schema**: business profile, clients, items with auto-generated part numbers, documents with quotation → invoice → receipt links, lines, payments, sequences, dashboard views and audit log.
- **Phase 2:** full Clients and Items CRUD, searchable client directory, item catalogue with auto-generated read-only part numbers, Part Numbers registry with usage counts, editable business profile with PNG logo upload, toasts and reusable drawer/modal UI.
- **Phase 3:** live dashboard (KPIs, conversion pipeline, awaiting lists, recent documents), document list with filters, full document editor with part-number dropdown and per-document currency selection (defaults to MYR), linked document detail view, manual creation, quotation → invoice → receipt conversion, duplication, status changes and printing.
- **Phase 4:** branded A4 PDF templates for all three document types with your logo and business profile, native save dialog and download from the document detail page or documents list. The PDF library is lazy-loaded so startup stays fast.
- **Simplified workflow:** every document uses just three statuses — **Created → Converted → Closed**. Quotations convert to invoices, invoices convert to receipts, and any document can be closed early. Manual creation still works at any step.

---

## Requirements

| Requirement | Notes |
| --- | --- |
| Rust | 1.80+ (with the MSVC toolchain on Windows) |
| Node.js | 22+ |
| WebView2 | Pre-installed on Windows 11 |
| Database | A Neon PostgreSQL connection string |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Build the frontend and Rust binary, then launch the app
npm start
```

`npm start` rebuilds the frontend and Rust binary, then launches the app directly — the window appears in under a second.

| Command | When to use |
| --- | --- |
| `npm start` | Default development — rebuilds frontend + Rust binary then launches |
| `npm run launch` | Day-to-day launching without code changes (skips the frontend rebuild) |
| `npm run tauri:dev` | Hot reload only — internal dev server adds ~25 seconds of startup overhead |

### First Launch

1. Paste your Neon connection string (`postgresql://…`).
2. (Optional) Click **Test connection**.
3. Click **Save & continue**. The app creates all tables automatically.

> Startup is non-blocking: the window and navigation appear immediately while the database connects in the background ("Connecting…" in the sidebar). Neon's free tier can take **20–30 seconds** to wake from suspension; with a **180-second timeout** the app waits long enough for the connection to establish.

---

## Build & Release

```bash
npm test            # unit tests (money helpers, status helpers)
npm run build       # type-check + production frontend bundle
npm run tauri build # release build + Windows installers
```

Installers are written to `src-tauri/target/release/bundle/`:

| Installer | Path |
| --- | --- |
| MSI | `src-tauri/target/release/bundle/msi/GalacticEnterprise_0.3.0_x64_en-US.msi` |
| NSIS | `src-tauri/target/release/bundle/nsis/GalacticEnterprise_0.3.0_x64-setup.exe` |

---

## Auto-Updates (GitHub Actions)

Releases are built automatically on tag push. The app checks for updates on startup and shows an indicator in the header when a new version is available.

### Release Workflow

```bash
# 1. Make changes, commit
git add . && git commit -m "feat: your changes"

# 2. Bump version in BOTH files:
#    package.json          -> "version": "0.4.0"
#    src-tauri/Cargo.toml  -> version = "0.4.0"

# 3. Tag & push (triggers GitHub Actions build + release)
git tag v0.4.0
git push origin main --tags
```

### One-Time Setup (Already Done)

1. **GitHub Secrets** (Settings → Secrets → Actions):
   - `TAURI_PRIVATE_KEY` — content of `keypair.toml`
   - `TAURI_KEY_PASSWORD` — your key password

2. **Updater config** in `src-tauri/tauri.conf.json`:
   - `pubkey` — public key from `keypair.toml.pub`
   - `endpoints` — GitHub Releases `latest.json` URL

3. **Frontend** in `src/main.tsx`:
   - Calls `check()` from `@tauri-apps/plugin-updater` on startup
   - Auto-downloads and installs updates via `downloadAndInstall()`

4. **Update indicator** in header (top-right):
   - Shows green badge with version when an update is available
   - Click **"Update"** button to download & install immediately
   - Checks automatically every 4 hours

### What Users Get

- **Auto-update** on next app launch (silent background check)
- **Manual update** via header indicator (shows version, one-click install)
- **Manual download** from GitHub Releases page (`.msi` / `.exe`)

> ⚠️ Keep `keypair.toml` secure. If lost, you cannot sign updates.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd+N` | New quotation |
| `Ctrl/Cmd+K` | Focus search |
| `Ctrl/Cmd+1…6` | Sidebar sections |
| `Ctrl/Cmd+Shift+L` | Toggle theme |
| `?` | Shortcut help |
| `Esc` | Close panel |

---

## Useful Commands

```bash
cargo check                        # from src-tauri/
npm run build                      # type-check + production frontend bundle
python scripts/make_icons.py       # regenerate app icons
```

---

## Project Layout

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

---

## ☕ Support the Project

If you found these tools useful, saved some time on a project, or just want to say thanks, consider buying me a coffee. It keeps the caffeine flowing and the code compiling!

[<img src="https://cdn.ko-fi.com/cdn/kofi2.png?v=3" alt="Buy me a coffee" width="150" height="41"/>](https://ko-fi.com/nsdotmy)

---

<center>
  <i>Built with ❤️ using Tauri 2, React, TypeScript and Neon PostgreSQL.</i>
</center>
