use base64::Engine;
use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

pub fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|item| item.trim().to_string())
        .filter(|item| !item.is_empty())
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Client {
    pub id: Uuid,
    pub name: String,
    pub company: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
    pub notes: Option<String>,
    pub archived: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ClientInput {
    pub name: String,
    #[serde(default)]
    pub company: Option<String>,
    #[serde(default)]
    pub email: Option<String>,
    #[serde(default)]
    pub phone: Option<String>,
    #[serde(default)]
    pub address: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct Item {
    pub id: Uuid,
    pub part_number: String,
    pub name: String,
    pub description: Option<String>,
    pub unit_price_cents: i64,
    pub unit: String,
    pub active: bool,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ItemInput {
    pub name: String,
    #[serde(default)]
    pub description: Option<String>,
    pub unit_price_cents: i64,
    #[serde(default = "default_unit")]
    pub unit: String,
    #[serde(default = "default_true")]
    pub active: bool,
}

fn default_unit() -> String {
    "pcs".to_string()
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct PartNumber {
    pub part_number: String,
    pub item_id: Uuid,
    pub name: String,
    pub description: Option<String>,
    pub unit_price_cents: i64,
    pub unit: String,
    pub active: bool,
    pub usage_count: i64,
}

#[derive(Debug, Clone, FromRow)]
pub struct BusinessProfileRow {
    pub id: Uuid,
    pub name: String,
    pub address_line1: Option<String>,
    pub address_line2: Option<String>,
    pub city: Option<String>,
    pub region: Option<String>,
    pub postal_code: Option<String>,
    pub country: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub website: Option<String>,
    pub logo_png: Option<Vec<u8>>,
    pub default_terms: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize)]
pub struct BusinessProfile {
    pub id: Uuid,
    pub name: String,
    pub address_line1: Option<String>,
    pub address_line2: Option<String>,
    pub city: Option<String>,
    pub region: Option<String>,
    pub postal_code: Option<String>,
    pub country: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub website: Option<String>,
    pub logo_data_url: Option<String>,
    pub default_terms: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl From<BusinessProfileRow> for BusinessProfile {
    fn from(row: BusinessProfileRow) -> Self {
        let logo_data_url = row.logo_png.map(|bytes| {
            format!(
                "data:image/png;base64,{}",
                base64::engine::general_purpose::STANDARD.encode(bytes)
            )
        });

        Self {
            id: row.id,
            name: row.name,
            address_line1: row.address_line1,
            address_line2: row.address_line2,
            city: row.city,
            region: row.region,
            postal_code: row.postal_code,
            country: row.country,
            phone: row.phone,
            email: row.email,
            website: row.website,
            logo_data_url,
            default_terms: row.default_terms,
            created_at: row.created_at,
            updated_at: row.updated_at,
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
pub struct BusinessProfileInput {
    pub name: String,
    #[serde(default)]
    pub address_line1: Option<String>,
    #[serde(default)]
    pub address_line2: Option<String>,
    #[serde(default)]
    pub city: Option<String>,
    #[serde(default)]
    pub region: Option<String>,
    #[serde(default)]
    pub postal_code: Option<String>,
    #[serde(default)]
    pub country: Option<String>,
    #[serde(default)]
    pub phone: Option<String>,
    #[serde(default)]
    pub email: Option<String>,
    #[serde(default)]
    pub website: Option<String>,
    #[serde(default)]
    pub default_terms: Option<String>,
    #[serde(default)]
    pub logo_data_url: Option<String>,
}

pub fn decode_logo(data_url: Option<String>) -> crate::error::AppResult<Option<Vec<u8>>> {
    match clean(data_url) {
        None => Ok(None),
        Some(value) => {
            let encoded = value.split_once(',').map(|(_, rest)| rest).unwrap_or(&value);
            base64::engine::general_purpose::STANDARD
                .decode(encoded)
                .map(Some)
                .map_err(|err| crate::error::AppError::Other(format!("Invalid logo image: {err}")))
        }
    }
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum DocumentKind {
    Quotation,
    Invoice,
    Receipt,
}

impl DocumentKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            DocumentKind::Quotation => "quotation",
            DocumentKind::Invoice => "invoice",
            DocumentKind::Receipt => "receipt",
        }
    }

    pub fn parse(value: &str) -> crate::error::AppResult<Self> {
        match value {
            "quotation" => Ok(DocumentKind::Quotation),
            "invoice" => Ok(DocumentKind::Invoice),
            "receipt" => Ok(DocumentKind::Receipt),
            _ => Err(crate::error::AppError::Other(format!(
                "Unknown document kind: {value}"
            ))),
        }
    }
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum DocumentStatus {
    Created,
    Converted,
    Closed,
}

impl DocumentStatus {
    pub fn as_str(&self) -> &'static str {
        match self {
            DocumentStatus::Created => "created",
            DocumentStatus::Converted => "converted",
            DocumentStatus::Closed => "closed",
        }
    }

    pub fn parse(value: &str) -> crate::error::AppResult<Self> {
        match value {
            "created" => Ok(DocumentStatus::Created),
            "converted" => Ok(DocumentStatus::Converted),
            "closed" => Ok(DocumentStatus::Closed),
            _ => Err(crate::error::AppError::Other(format!(
                "Unknown document status: {value}"
            ))),
        }
    }
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct DocumentView {
    pub id: Uuid,
    pub kind: String,
    pub number: String,
    pub client_id: Uuid,
    pub client_name: String,
    pub client_address: Option<String>,
    pub quotation_id: Option<Uuid>,
    pub quotation_number: Option<String>,
    pub invoice_id: Option<Uuid>,
    pub invoice_number: Option<String>,
    pub issue_date: NaiveDate,
    pub due_date: Option<NaiveDate>,
    pub status: String,
    pub currency: String,
    pub delivery_type: Option<String>,
    pub subtotal_cents: i64,
    pub total_cents: i64,
    pub notes: Option<String>,
    pub terms: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
    pub has_children: bool,
    pub link_state: String,
}

#[derive(Debug, Clone, Serialize, FromRow)]
pub struct DocumentLine {
    pub id: Uuid,
    pub document_id: Uuid,
    pub position: i32,
    pub item_id: Option<Uuid>,
    pub part_number: Option<String>,
    pub description: String,
    pub quantity: f64,
    pub unit_price_cents: i64,
    pub line_total_cents: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct DocumentDetail {
    pub document: DocumentView,
    pub lines: Vec<DocumentLine>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct DocumentLineInput {
    #[serde(default)]
    pub item_id: Option<String>,
    #[serde(default)]
    pub part_number: Option<String>,
    pub description: String,
    pub quantity: f64,
    pub unit_price_cents: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct DocumentInput {
    pub kind: DocumentKind,
    pub client_id: String,
    pub issue_date: String,
    #[serde(default)]
    pub due_date: Option<String>,
    #[serde(default = "default_currency")]
    pub currency: String,
    #[serde(default)]
    pub delivery_type: Option<String>,
    #[serde(default = "default_draft")]
    pub status: DocumentStatus,
    #[serde(default)]
    pub notes: Option<String>,
    #[serde(default)]
    pub terms: Option<String>,
    #[serde(default)]
    pub lines: Vec<DocumentLineInput>,
}

fn default_draft() -> DocumentStatus {
    DocumentStatus::Created
}

fn default_currency() -> String {
    "MYR".to_string()
}

#[derive(Debug, Clone, Serialize)]
pub struct DashboardKpis {
    pub quotations_not_converted: i64,
    pub invoices_without_receipt: i64,
    pub outstanding_cents: i64,
    pub received_this_month_cents: i64,
    pub overdue_count: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct DashboardPipeline {
    pub quotations: i64,
    pub invoices: i64,
    pub receipts: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct DashboardData {
    pub kpis: DashboardKpis,
    pub pipeline: DashboardPipeline,
    pub awaiting_quotations: Vec<DocumentView>,
    pub awaiting_receipts: Vec<DocumentView>,
    pub recent_documents: Vec<DocumentView>,
}
