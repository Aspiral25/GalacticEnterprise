export interface SetupStatus {
  configured: boolean;
  connected: boolean;
  message: string | null;
}

export interface ConnectionTest {
  ok: boolean;
  host: string;
  port: number;
  database: string;
  username: string;
  message: string;
}

export interface ConnectionInfo {
  configured: boolean;
  host: string;
  port: number;
  database: string;
  username: string;
}

export interface AppInfo {
  name: string;
  version: string;
}

export interface AppErrorPayload {
  code: string;
  message: string;
}

export interface Client {
  id: string;
  name: string;
  company: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClientInput {
  name: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
}

export interface Item {
  id: string;
  part_number: string;
  name: string;
  description: string | null;
  unit_price_cents: number;
  unit: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ItemInput {
  name: string;
  description?: string | null;
  unit_price_cents: number;
  unit?: string;
  active?: boolean;
}

export interface PartNumber {
  part_number: string;
  item_id: string;
  name: string;
  description: string | null;
  unit_price_cents: number;
  unit: string;
  active: boolean;
  usage_count: number;
}

export interface BusinessProfile {
  id: string;
  name: string;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  logo_data_url: string | null;
  default_terms: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessProfileInput {
  name: string;
  address_line1?: string | null;
  address_line2?: string | null;
  city?: string | null;
  region?: string | null;
  postal_code?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  default_terms?: string | null;
  logo_data_url?: string | null;
}

export type DocumentKind = "quotation" | "invoice" | "receipt";
export type DocumentStatus = "created" | "converted" | "closed";

export interface DocumentView {
  id: string;
  kind: DocumentKind;
  number: string;
  client_id: string;
  client_name: string;
  client_address: string | null;
  quotation_id: string | null;
  quotation_number: string | null;
  invoice_id: string | null;
  invoice_number: string | null;
  issue_date: string;
  due_date: string | null;
  status: DocumentStatus;
  currency: string;
  delivery_type: string | null;
  subtotal_cents: number;
  total_cents: number;
  notes: string | null;
  terms: string | null;
  created_at: string;
  updated_at: string;
  has_children: boolean;
  link_state: "final" | "complete" | "partial" | "broken" | "pending";
}

export interface DocumentLine {
  id: string;
  document_id: string;
  position: number;
  item_id: string | null;
  part_number: string | null;
  description: string;
  quantity: number;
  unit_price_cents: number;
  line_total_cents: number;
}

export interface DocumentDetail {
  document: DocumentView;
  lines: DocumentLine[];
}

export interface DocumentLineInput {
  item_id?: string | null;
  part_number?: string | null;
  description: string;
  quantity: number;
  unit_price_cents: number;
}

export interface DocumentInput {
  kind: DocumentKind;
  client_id: string;
  issue_date: string;
  due_date?: string | null;
  currency?: string;
  delivery_type?: string | null;
  status: DocumentStatus;
  notes?: string | null;
  terms?: string | null;
  lines: DocumentLineInput[];
}

export interface DashboardData {
  kpis: {
    quotations_not_converted: number;
    invoices_without_receipt: number;
    outstanding_cents: number;
    received_this_month_cents: number;
    overdue_count: number;
  };
  pipeline: {
    quotations: number;
    invoices: number;
    receipts: number;
  };
  awaiting_quotations: DocumentView[];
  awaiting_receipts: DocumentView[];
  recent_documents: DocumentView[];
}
