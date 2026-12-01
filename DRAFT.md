# GalacticEnterprise — Quotation, Invoicing & Receipt System (Draft v0.1)

**Status:** Draft for review — no code written yet.
**Target:** Tauri 2 desktop app · Rust core + React/TypeScript UI · Neon PostgreSQL

---

## 1. Product overview

A single-user desktop application to create, manage and print three kinds of business documents:

| Document | Purpose | Typical flow |
|---|---|---|
| **Quotation** | Propose work/prices to a client | Created → Converted (invoice generated) → Closed |
| **Invoice** | Bill a client for agreed work | Created → Converted (receipt issued) → Closed |
| **Receipt** | Confirm payment received | Created → Closed |

Documents can be created **manually** in any type (a walk-in job can go straight to an invoice or receipt), **or** converted up the chain: **quotation → invoice → receipt**. Only three statuses are used everywhere: **Created**, **Converted**, **Closed**. Every document detail shows what it was converted from and what it converted to, so the full chain is traceable.

Version 1 scope (confirmed): **PDF export & print**, **clients & items database**, **dashboard with search/filters**.
Explicitly deferred: tax/discounts/multi-currency, email sending, multi-user login.

**Part numbers (confirmed addition):** every catalogue item has a unique, **auto-generated** part number. It is the primary human-facing key, used in a searchable dropdown when building documents so repeat quotes/invoices are just a pick-and-confirm. A dedicated **Part Numbers** tab lists every registered part number.

---

## 2. Architecture

```
┌──────────────────────────────────────────────────────────────┐
│ Tauri 2 desktop window (webview)                             │
│  React + TypeScript + Vite + Tailwind + shadcn-style UI      │
│  ─ routes, forms, tables, document preview, PDF templates ─  │
└───────────────────────────┬──────────────────────────────────┘
                            │ typed `invoke()` IPC bridge
┌───────────────────────────▼──────────────────────────────────┐
│ Rust core (Tauri commands)                                   │
│  commands/  domain/  services/  db/  error.rs                │
│  - validation, numbering, money math, PDF data assembly      │
└───────────────────────────┬──────────────────────────────────┘
                            │ SQL over TLS (sqlx + rustls)
┌───────────────────────────▼──────────────────────────────────┐
│ Neon PostgreSQL                                              │
│  business_profile, clients, items, documents,                │
│  document_lines, payments, sequences, dashboard views,       │
│  audit_log                                                   │
└──────────────────────────────────────────────────────────────┘
```

**Key principles**
- All business rules and database access live in Rust; the frontend never talks to Postgres directly.
- Money is stored as **integer minor units** (`bigint` cents) — no floating point, no rounding bugs.
- Document numbers and part numbers are generated atomically in the database (see §4).
- Conversion links between documents are stored explicitly, and dashboard counts are derived from those links.
- Secrets (Neon connection string) are stored in the **OS keychain**, never in the frontend bundle or source.

---

## 3. Technology choices

### Rust side
| Concern | Choice | Why |
|---|---|---|
| Desktop shell | Tauri 2 | Small binaries, native installers, Rust backend, web UI freedom |
| DB access | `sqlx` (tokio, rustls, postgres) | Async, compile-time-checked queries, TLS for Neon |
| Migrations | `sqlx migrate` | Versioned SQL checked into the repo |
| Serialization | `serde` + `serde_json` | Typed IPC DTOs |
| Secrets | `keyring` | Store connection string in Windows Credential Manager / Keychain / libsecret |
| Errors | custom `AppError` → serializable `{ code, message }` | Consistent frontend error handling |
| Logging | `tracing` + `tracing-appender` | Diagnosable production issues |
| Tests | `sqlx::test`, unit tests for numbering/money | Regression safety |

### Frontend side
| Concern | Choice | Why |
|---|---|---|
| Framework | React 18 + TypeScript | Best component ecosystem for a polished UI |
| Build | Vite | Fast dev/HMR inside Tauri |
| Styling | Tailwind CSS + custom shadcn-style primitives | Consistent, professional look |
| Icons | `lucide-react` | Clean line icons |
| Tables | TanStack Table + TanStack Query | Sorting, filtering, caching for document lists |
| Forms | React Hook Form + Zod | Typed validation mirroring Rust rules |
| PDF | `@react-pdf/renderer` | Branded, reusable templates for all 3 document types |
| Notifications | `sonner` toasts | Lightweight feedback |

> **Open alternative:** PDF generation can be moved fully into Rust (`genpdf` / `printpdf`) if you prefer all logic server-side. React-PDF was chosen for v1 because it produces the most attractive branded layout with the least friction. The same document data feeds both PDF and on-screen preview.

---

## 4. Database schema (Neon PostgreSQL)

```sql
-- Business profile: one row, editable in Settings
CREATE TABLE business_profile (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name            text NOT NULL,
    address_line1   text,
    address_line2   text,
    city            text,
    region          text,
    postal_code     text,
    country         text,
    phone           text,
    email           text,
    website         text,
    logo_png        bytea,              -- stored in DB, no external file dependency
    default_terms   text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE clients (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name        text NOT NULL,
    company     text,
    email       text,
    phone       text,
    address     text,
    notes       text,
    archived    boolean NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX clients_name_idx ON clients (name);

-- Product/service catalogue. Every item has a unique, auto-generated part number.
CREATE TABLE items (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    part_number      text NOT NULL UNIQUE,   -- e.g. MNY-00001; generated, read-only in the UI
    name             text NOT NULL,
    description      text,
    unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0),
    unit             text NOT NULL DEFAULT 'pcs',
    active           boolean NOT NULL DEFAULT true,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now()
);
-- part_number is the stable human-facing key: repeat quotes/invoices pick it from a dropdown.

-- Part numbers are auto-assigned from an atomic sequence; users never type them.
CREATE TABLE part_number_sequences (
    scope       text PRIMARY KEY DEFAULT 'default',
    prefix      text NOT NULL DEFAULT 'MNY',
    last_number integer NOT NULL DEFAULT 0
);

CREATE OR REPLACE FUNCTION next_part_number()
RETURNS text AS $$
DECLARE
    v_prefix  text;
    v_number  integer;
BEGIN
    INSERT INTO part_number_sequences (scope, prefix, last_number)
    VALUES ('default', 'MNY', 1)
    ON CONFLICT (scope)
    DO UPDATE SET last_number = part_number_sequences.last_number + 1
    RETURNING prefix, last_number INTO v_prefix, v_number;

    RETURN format('%s-%s', v_prefix, lpad(v_number::text, 5, '0'));
END;
$$ LANGUAGE plpgsql;
-- Result: MNY-00001, MNY-00002, ...

-- Enforce auto-generation: BEFORE INSERT always assigns, BEFORE UPDATE forbids changes.
CREATE OR REPLACE FUNCTION assign_part_number() RETURNS trigger AS $$
BEGIN
    NEW.part_number := next_part_number();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER items_assign_part_number
BEFORE INSERT ON items FOR EACH ROW EXECUTE FUNCTION assign_part_number();

CREATE OR REPLACE FUNCTION lock_part_number() RETURNS trigger AS $$
BEGIN
    IF NEW.part_number IS DISTINCT FROM OLD.part_number THEN
        RAISE EXCEPTION 'part_number is auto-generated and cannot be changed';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER items_lock_part_number
BEFORE UPDATE ON items FOR EACH ROW EXECUTE FUNCTION lock_part_number();

CREATE TYPE document_kind   AS ENUM ('quotation', 'invoice', 'receipt');
CREATE TYPE document_status AS ENUM ('created', 'converted', 'closed');
CREATE TYPE payment_method  AS ENUM ('cash', 'bank_transfer', 'card', 'other');

CREATE TABLE documents (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind            document_kind NOT NULL,
    number          text NOT NULL,
    client_id       uuid NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    quotation_id    uuid REFERENCES documents(id),  -- set when invoice is converted from a quotation
    invoice_id      uuid REFERENCES documents(id),  -- set when receipt is converted from an invoice
    issue_date      date NOT NULL DEFAULT CURRENT_DATE,
    due_date        date,
    status          document_status NOT NULL DEFAULT 'created',
    currency        char(3) NOT NULL DEFAULT 'USD',   -- display only in v1; one currency assumed
    subtotal_cents  bigint NOT NULL DEFAULT 0,
    total_cents     bigint NOT NULL DEFAULT 0,
    notes           text,
    terms           text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now(),
    UNIQUE (kind, number),
    CONSTRAINT document_links_valid CHECK (
        (quotation_id IS NULL OR kind = 'invoice') AND
        (invoice_id   IS NULL OR kind = 'receipt')
    ),
    CONSTRAINT document_no_self_link CHECK (
        id <> quotation_id AND id <> invoice_id
    )
);
-- One conversion per source document in v1; relax these indexes if partial billing is needed later.
CREATE UNIQUE INDEX documents_one_invoice_per_quotation
    ON documents (quotation_id) WHERE quotation_id IS NOT NULL;
CREATE UNIQUE INDEX documents_one_receipt_per_invoice
    ON documents (invoice_id) WHERE invoice_id IS NOT NULL;
CREATE INDEX documents_list_idx ON documents (kind, issue_date DESC);
CREATE INDEX documents_client_idx ON documents (client_id);
CREATE INDEX documents_status_idx ON documents (status);

CREATE TABLE document_lines (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id      uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    position         integer NOT NULL,
    item_id          uuid REFERENCES items(id) ON DELETE SET NULL,
    part_number      text,               -- snapshot at document creation; free-text lines leave null
    description      text NOT NULL,
    quantity         numeric(12,3) NOT NULL CHECK (quantity > 0),
    unit_price_cents bigint NOT NULL CHECK (unit_price_cents >= 0),
    line_total_cents bigint NOT NULL,
    UNIQUE (document_id, position)
);

CREATE TABLE payments (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id      uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    method          payment_method NOT NULL,
    reference       text,
    amount_cents    bigint NOT NULL CHECK (amount_cents > 0),
    paid_at         timestamptz NOT NULL DEFAULT now()
);

-- Atomic, gap-free serial numbers per document kind per year
CREATE TABLE document_sequences (
    kind        document_kind NOT NULL,
    year        integer NOT NULL,
    prefix      text NOT NULL,              -- e.g. QUO, INV, RCP
    last_number integer NOT NULL DEFAULT 0,
    PRIMARY KEY (kind, year)
);

CREATE OR REPLACE FUNCTION next_document_number(p_kind document_kind, p_year integer)
RETURNS text AS $$
DECLARE
    v_prefix  text;
    v_number  integer;
BEGIN
    INSERT INTO document_sequences (kind, year, prefix, last_number)
    VALUES (p_kind, p_year,
            CASE p_kind WHEN 'quotation' THEN 'QUO'
                        WHEN 'invoice' THEN 'INV' ELSE 'RCP' END, 1)
    ON CONFLICT (kind, year)
    DO UPDATE SET last_number = document_sequences.last_number + 1
    RETURNING prefix, last_number INTO v_prefix, v_number;

    RETURN format('%s-%s-%s', v_prefix, p_year, lpad(v_number::text, 4, '0'));
END;
$$ LANGUAGE plpgsql;
-- Result format: QUO-2026-0001 / INV-2026-0001 / RCP-2026-0001

-- Dashboard conversion views (derived from links, so counts cannot drift from the data)
CREATE VIEW quotation_conversion AS
SELECT q.id, q.number, q.client_id, q.issue_date, q.status, q.total_cents,
       i.id AS invoice_id, i.number AS invoice_number
FROM documents q
LEFT JOIN documents i ON i.quotation_id = q.id AND i.status <> 'closed'
WHERE q.kind = 'quotation';

CREATE VIEW invoice_receipt_status AS
SELECT i.id, i.number, i.client_id, i.issue_date, i.due_date, i.status, i.total_cents,
       r.id AS receipt_id, r.number AS receipt_number
FROM documents i
LEFT JOIN documents r ON r.invoice_id = i.id AND r.status <> 'closed'
WHERE i.kind = 'invoice';

CREATE TABLE audit_log (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    document_id  uuid REFERENCES documents(id) ON DELETE CASCADE,
    action       text NOT NULL,
    detail       jsonb,
    created_at   timestamptz NOT NULL DEFAULT now()
);
```

**Notes on the schema**
- Every catalogue item gets a unique `part_number` (`MNY-00001`) assigned by a DB trigger on insert; it is read-only afterwards. `document_lines.part_number` snapshots it so historical documents stay correct.
- Conversion links live on the target document (`quotation_id` on invoices, `invoice_id` on receipts). Dashboard conversion counts come from the views above, so they always match the actual links. Manually created documents simply have no link.
- Numbers are unique per `kind` (not per year) in the DB constraint; the year is embedded in the string, so `QUO-2026-0001` and `QUO-2027-0001` never collide. The sequence table resets naturally each year.
- `ON DELETE RESTRICT` on `documents.client_id` protects history; clients are archived rather than deleted.
- Deleting a document removes its lines (cascade) but numbering is never reused — acceptable and standard.
- `updated_at` maintenance can be done with a small trigger added in a later migration.

---

## 5. Frontend / UI plan

### Navigation (left sidebar)
- **Dashboard**
- **Documents** (Quotations · Invoices · Receipts tabs)
- **Clients**
- **Items** (catalogue editing)
- **Part Numbers** (registry of every registered part number)
- **Settings**

### Screens
| Screen | Contents |
|---|---|
| **Dashboard** | **Conversion pipeline** (Quotations → Invoices → Receipts, with counts and conversion rates); KPI cards including **quotations not converted to invoice** and **invoices without a receipt**; two action lists ("Quotations awaiting conversion", "Invoices awaiting receipt") with **Convert to invoice** / **Issue receipt** buttons; outstanding & received-this-month totals, overdue count; recent documents table; quick actions "New quotation", "New invoice", "New receipt"; simple status breakdown |
| **Documents list** | Search by number/client; filters for kind, status, date range, converted / not converted; sortable columns (number, client, issue date, total, status, source); row actions (view, convert to invoice/receipt where applicable, duplicate, PDF, delete) |
| **Document editor** | Client picker (searchable), issue/due dates, line-items grid with a **part-number dropdown** (type-ahead by part number or name; selecting auto-fills description and unit price, and snapshots the part number), or free-text line, qty, unit price, computed line total; notes & terms, live total summary; actions "Save draft" / "Finalize" |
| **Document preview** | Pixel-accurate A4 preview matching the PDF template; **Links panel** showing "Converted from QUO-2026-0001" / "Converted to INV-2026-0001" with click-through and the full chain; Download PDF, Print, Duplicate, Convert actions, status transition controls |
| **Clients** | Searchable table, add/edit drawer with contact & address fields, archive action |
| **Items** | Searchable catalogue table, add/edit drawer with name, description, price, unit, active toggle; part number shown read-only after being auto-generated on save |
| **Part Numbers** | Read-optimised registry tab of every registered part number: part number, item name, unit price, unit, status, and usage count (how many quotes/invoices it appears in); search/filter by part number or name; click a row to open the item or view where it has been used |
| **Settings** | Business profile + logo upload, default terms, document prefixes/year display, part-number prefix, DB connection status & reconfigure |

### Conversion behaviour
- **Only three statuses:** Created (needs action) → Converted (next document generated) → Closed (finished).
- **Convert quotation → invoice:** copies client, lines, notes/terms and totals into a new invoice with a fresh `INV-…` number, sets `quotation_id`, marks the quotation `converted`, and opens the new invoice for review.
- **Convert invoice → receipt:** same pattern into a new receipt with `invoice_id` set; the invoice becomes `converted`.
- **Manual creation stays first-class:** New invoice / New receipt buttons work with no source document; links are simply empty.
- A `closed` document is complete; use **Close** on any document to finish it early (e.g. a rejected quote).

### Visual direction
- Clean, modern SaaS aesthetic: soft gray canvas, white cards, rounded corners (10–12px), subtle shadows.
- Accent color: indigo/emerald; semantic colors for statuses (created=amber, converted=indigo, closed=green).
- Typography: Inter (UI) + a serif for document headings; generous spacing, clear alignment.
- Responsive down to ~1024px; light/dark theme toggle; keyboard shortcuts for common actions; toast feedback; confirmation dialogs for destructive actions.
- Empty states with helpful calls to action, skeleton loaders while data loads.

### PDF templates
Three templates sharing one design system (logo, business header, client block, meta grid, line-items table, totals, notes/terms, footer). Rendered by `@react-pdf/renderer`; Print uses browser print CSS driven by the same data.

---

## 6. Rust module layout (proposed)

```
src-tauri/
  src/
    main.rs              # Tauri builder, plugin registration, state setup
    error.rs             # AppError + IPC error conversion
    state.rs             # AppState { db: PgPool, config }
    domain/
      mod.rs
      money.rs           # Money(cents) type, formatting helpers
      documents.rs       # Kind, Status, Document, Line DTOs
      clients.rs
      items.rs
    db/
      mod.rs
      pool.rs            # pool creation from keychain connection string
      migrations/        # *.sql
    services/
      numbering.rs       # document + part-number sequence invocation
      documents.rs       # validation, totals, status transitions
      conversions.rs     # quotation -> invoice -> receipt copying and link integrity
      pdf_data.rs        # assembles view model for PDF/preview
    commands/
      mod.rs
      clients.rs
      items.rs
      parts.rs           # part-number registry and lookup for dropdowns
      documents.rs
      dashboard.rs
      settings.rs
```

Frontend:

```
src/
  main.tsx  App.tsx
  lib/          # invoke wrapper, types, formatters, query client
  components/   # ui primitives, layout, tables, pickers, preview
  routes/       # dashboard, documents, clients, items, part-numbers, settings
  pdf/          # document PDF templates
```

---

## 7. Implementation phases

1. **Foundation** — Tauri + Vite + Tailwind scaffold; keychain-backed connection setup screen; Neon pool & migrations; app shell/navigation; dark mode.
2. **Core data** — Clients and Items CRUD commands + screens; auto-generated, read-only part numbers; Part Numbers registry tab; business profile settings.
3. **Dashboard** — Conversion views and KPIs; "quotation not converted" / "invoice without receipt" action lists; recent documents; quick actions; search/filters.
4. **Documents** — Numbering service; document create/read/update/delete; editor UI with part-number dropdown and snapshotting; manual creation and conversion flows; status workflow; line-item math; duplication; link display on detail.
5. **PDF & print** — Three branded templates, preview parity, download & print.
6. **Polish** — Search/filters/sorting, validation & error states, empty/loading states, shortcuts, tests, Windows installer build.

---

## 8. Testing & quality
- Unit tests for money arithmetic, number formatting, document/part-number sequence logic, and unique part-number validation.
- `sqlx::test` integration tests against a local/throwaway Postgres mirror of the Neon schema.
- Frontend type-checking (`tsc`) and lint; a few component tests with Vitest for critical forms.
- Manual end-to-end checklist: create client → item → quotation → convert to invoice → convert to receipt → PDF; plus a separate manual invoice and manual receipt with no source document.
- Dashboard tests: conversion counts match the stored links; voided documents are excluded from "awaiting" lists.

## 9. Security & operations
- Connection string entered once in a first-run setup screen, saved to OS keychain; read at startup.
- No user-supplied SQL; all queries parameterized via `sqlx`.
- Validate all input on the Rust side (never trust the webview).
- Document that Neon's free tier suspends after inactivity and that regular backups/exports should be configured.

---

## 10. Open items to confirm before coding
1. **Currency** — assume a single currency (which one?) for v1; no conversion.
2. **Numbering format** — is `QUO-YYYY-0001 / INV-YYYY-0001 / RCP-YYYY-0001` acceptable, or do you have an existing convention?
3. **Business details** — name, address, logo, default terms, and any bank/payment details to prefill Settings.
4. **Document workflow** — confirmed: quotation → invoice → receipt, manual creation allowed at any step, and only three statuses (Created / Converted / Closed). Still open: extra fields (PO number, reference) or partial conversion (one quotation billed across several invoices).
5. **Logo/branding** — do you have a logo file, or should a placeholder be used for the first build?
6. **Part-number format** — auto-generated and read-only, `MNY-00001` by default (prefix configurable in Settings). Is that acceptable, or do you use an existing convention such as `ABC-1234`?

---

*Draft prepared for review. Once approved, implementation can begin at Phase 1.*
