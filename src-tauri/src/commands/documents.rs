use chrono::{Datelike, NaiveDate, Utc};
use sqlx::{PgConnection, QueryBuilder};
use tauri::State;
use uuid::Uuid;

use crate::{
    db,
    domain::{
        clean, DocumentDetail, DocumentInput, DocumentKind, DocumentLine, DocumentLineInput,
        DocumentStatus, DocumentView,
    },
    error::{AppError, AppResult},
    state::AppState,
};

fn parse_uuid(value: &str) -> AppResult<Uuid> {
    Uuid::parse_str(value).map_err(|_| AppError::Other("Invalid document id".into()))
}

fn parse_date(value: &str) -> AppResult<NaiveDate> {
    NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .map_err(|_| AppError::Other(format!("Invalid date: {value}")))
}

/// Validate and round a quantity to the three decimals stored by the database.
fn quantity_value(value: f64) -> AppResult<f64> {
    if !value.is_finite() || value <= 0.0 {
        return Err(AppError::Other("Quantity must be greater than zero".into()));
    }
    let rounded = (value * 1000.0).round() / 1000.0;
    if (value - rounded).abs() > 1e-9 {
        return Err(AppError::Other(
            "Quantity can have at most three decimal places".into(),
        ));
    }
    if rounded <= 0.0 {
        return Err(AppError::Other("Quantity must be greater than zero".into()));
    }
    Ok(rounded)
}

fn line_total(line: &DocumentLineInput) -> AppResult<i64> {
    let quantity = quantity_value(line.quantity)?;
    if line.unit_price_cents < 0 {
        return Err(AppError::Other("Unit price cannot be negative".into()));
    }
    Ok((quantity * line.unit_price_cents as f64).round() as i64)
}

fn totals(lines: &[DocumentLineInput]) -> AppResult<(i64, i64)> {
    let mut subtotal = 0i64;
    for line in lines {
        subtotal += line_total(line)?;
    }
    Ok((subtotal, subtotal))
}

fn normalize_currency(value: &str) -> String {
    let trimmed = value.trim().to_uppercase();
    if trimmed.len() == 3 && trimmed.chars().all(|c| c.is_ascii_alphabetic()) {
        trimmed
    } else {
        "MYR".to_string()
    }
}

async fn next_number(
    tx: &mut PgConnection,
    kind: DocumentKind,
    year: i32,
) -> AppResult<String> {
    sqlx::query_scalar::<_, String>("SELECT next_document_number($1::document_kind, $2)")
        .bind(kind.as_str())
        .bind(year)
        .fetch_one(&mut *tx)
        .await
        .map_err(Into::into)
}

async fn insert_lines(
    tx: &mut PgConnection,
    document_id: Uuid,
    lines: &[DocumentLineInput],
) -> AppResult<()> {
    for (index, line) in lines.iter().enumerate() {
        let item_id = match clean(line.item_id.clone()) {
            Some(id) => Some(parse_uuid(&id)?),
            None => None,
        };
        let description = line.description.trim();
        if description.is_empty() {
            return Err(AppError::Other("Line description is required".into()));
        }

        sqlx::query(
            "INSERT INTO document_lines
             (document_id, position, item_id, part_number, description,
              quantity, unit_price_cents, line_total_cents)
             VALUES ($1, $2, $3, $4, $5, ($6::double precision)::numeric, $7, $8)",
        )
        .bind(document_id)
        .bind(index as i32 + 1)
        .bind(item_id)
        .bind(clean(line.part_number.clone()))
        .bind(description)
        .bind(quantity_value(line.quantity)?)
        .bind(line.unit_price_cents)
        .bind(line_total(line)?)
        .execute(&mut *tx)
        .await?;
    }
    Ok(())
}

async fn fetch_detail(pool: &sqlx::PgPool, id: Uuid) -> AppResult<DocumentDetail> {
    let document = sqlx::query_as::<_, DocumentView>("SELECT * FROM document_views WHERE id = $1")
        .bind(id)
        .fetch_optional(pool)
        .await?
        .ok_or_else(|| AppError::Other("Document not found".into()))?;
    let lines = sqlx::query_as::<_, DocumentLine>(
        "SELECT id, document_id, position, item_id, part_number, description,
                quantity::double precision AS quantity, unit_price_cents, line_total_cents
         FROM document_lines WHERE document_id = $1 ORDER BY position",
    )
    .bind(id)
    .fetch_all(pool)
    .await?;
    Ok(DocumentDetail { document, lines })
}

#[tauri::command]
pub async fn list_documents(
    kind: Option<String>,
    status: Option<String>,
    search: Option<String>,
    limit: Option<i64>,
    state: State<'_, AppState>,
) -> AppResult<Vec<DocumentView>> {
    let pool = db::pool(state.inner())?;
    let mut query = QueryBuilder::new("SELECT * FROM document_views WHERE 1 = 1");

    if let Some(kind) = kind {
        if !kind.is_empty() {
            DocumentKind::parse(&kind)?;
            query.push(" AND kind = ").push_bind(kind);
        }
    }
    if let Some(status) = status {
        if !status.is_empty() {
            DocumentStatus::parse(&status)?;
            query.push(" AND status = ").push_bind(status);
        }
    }
    if let Some(search) = search {
        let term = search.trim();
        if !term.is_empty() {
            let pattern = format!("%{}%", term);
            query
                .push(" AND (number ILIKE ")
                .push_bind(pattern.clone())
                .push(" OR client_name ILIKE ")
                .push_bind(pattern)
                .push(")");
        }
    }

    query.push(" ORDER BY issue_date DESC, created_at DESC");
    if let Some(limit) = limit {
        query.push(" LIMIT ").push_bind(limit);
    }

    Ok(query.build_query_as::<DocumentView>().fetch_all(&pool).await?)
}

#[tauri::command]
pub async fn get_document(id: String, state: State<'_, AppState>) -> AppResult<DocumentDetail> {
    let pool = db::pool(state.inner())?;
    fetch_detail(&pool, parse_uuid(&id)?).await
}

#[tauri::command]
pub async fn get_document_links(
    id: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<DocumentView>> {
    let pool = db::pool(state.inner())?;
    Ok(
        sqlx::query_as::<_, DocumentView>(
            "SELECT * FROM document_views WHERE quotation_id = $1 OR invoice_id = $1 ORDER BY created_at",
        )
        .bind(parse_uuid(&id)?)
        .fetch_all(&pool)
        .await?,
    )
}

#[tauri::command]
pub async fn create_document(
    input: DocumentInput,
    state: State<'_, AppState>,
) -> AppResult<DocumentDetail> {
    let pool = db::pool(state.inner())?;
    let client_id = parse_uuid(&input.client_id)?;
    let issue_date = parse_date(&input.issue_date)?;
    let due_date = match clean(input.due_date.clone()) {
        Some(value) => Some(parse_date(&value)?),
        None => None,
    };
    if input.lines.is_empty() {
        return Err(AppError::Other("Add at least one line item".into()));
    }
    if input.status != DocumentStatus::Created {
        return Err(AppError::Other(
            "New documents always start in the created status".into(),
        ));
    }
    let (subtotal, total) = totals(&input.lines)?;
    let currency = normalize_currency(&input.currency);

    let mut tx = pool.begin().await?;
    let number = next_number(&mut tx, input.kind, issue_date.year()).await?;
    let id = Uuid::new_v4();

    sqlx::query(
        "INSERT INTO documents
         (id, kind, number, client_id, issue_date, due_date, status, currency, delivery_type,
          subtotal_cents, total_cents, notes, terms)
         VALUES ($1, $2::document_kind, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
    )
    .bind(id)
    .bind(input.kind.as_str())
    .bind(number)
    .bind(client_id)
    .bind(issue_date)
    .bind(due_date)
    .bind(input.status.as_str())
    .bind(currency)
    .bind(clean(input.delivery_type))
    .bind(subtotal)
    .bind(total)
    .bind(clean(input.notes))
    .bind(clean(input.terms))
    .execute(&mut *tx)
    .await?;

    insert_lines(&mut tx, id, &input.lines).await?;
    tx.commit().await?;
    fetch_detail(&pool, id).await
}

#[tauri::command]
pub async fn update_document(
    id: String,
    input: DocumentInput,
    state: State<'_, AppState>,
) -> AppResult<DocumentDetail> {
    let pool = db::pool(state.inner())?;
    let document_id = parse_uuid(&id)?;
    let client_id = parse_uuid(&input.client_id)?;
    let issue_date = parse_date(&input.issue_date)?;
    let due_date = match clean(input.due_date.clone()) {
        Some(value) => Some(parse_date(&value)?),
        None => None,
    };
    if input.lines.is_empty() {
        return Err(AppError::Other("Add at least one line item".into()));
    }
    if input.status != DocumentStatus::Created {
        return Err(AppError::Other(
            "Documents must be in the created status to be edited".into(),
        ));
    }
    let (subtotal, total) = totals(&input.lines)?;
    let currency = normalize_currency(&input.currency);

    let mut tx = pool.begin().await?;
    let current: Option<(String, String)> =
        sqlx::query_as("SELECT status::text, kind::text FROM documents WHERE id = $1")
            .bind(document_id)
            .fetch_optional(&mut *tx)
            .await?;
    let (current_status, current_kind) =
        current.ok_or_else(|| AppError::Other("Document not found".into()))?;
    if current_status != "created" {
        return Err(AppError::Other(
            "Only created documents can be edited. Duplicate it to make changes.".into(),
        ));
    }
    if current_kind != input.kind.as_str() {
        return Err(AppError::Other(
            "Document type cannot be changed. Duplicate it instead.".into(),
        ));
    }

    sqlx::query(
        "UPDATE documents SET
            client_id = $2, issue_date = $3, due_date = $4, currency = $5,
            delivery_type = $6,
            subtotal_cents = $7, total_cents = $8,
            notes = $9, terms = $10, updated_at = now()
         WHERE id = $1",
    )
    .bind(document_id)
    .bind(client_id)
    .bind(issue_date)
    .bind(due_date)
    .bind(currency)
    .bind(clean(input.delivery_type))
    .bind(subtotal)
    .bind(total)
    .bind(clean(input.notes))
    .bind(clean(input.terms))
    .execute(&mut *tx)
    .await?;

    sqlx::query("DELETE FROM document_lines WHERE document_id = $1")
        .bind(document_id)
        .execute(&mut *tx)
        .await?;
    insert_lines(&mut tx, document_id, &input.lines).await?;
    tx.commit().await?;
    fetch_detail(&pool, document_id).await
}

#[tauri::command]
pub async fn delete_document(id: String, state: State<'_, AppState>) -> AppResult<()> {
    let pool = db::pool(state.inner())?;
    let document_id = parse_uuid(&id)?;

    let mut tx = pool.begin().await?;
    let row: Option<(String, Option<Uuid>, Option<Uuid>)> = sqlx::query_as(
        "SELECT status, quotation_id, invoice_id FROM documents WHERE id = $1 FOR UPDATE",
    )
    .bind(document_id)
    .fetch_optional(&mut *tx)
    .await?;
    let (status, quotation_id, invoice_id) =
        row.ok_or_else(|| AppError::Other("Document not found".into()))?;
    if status != "created" {
        return Err(AppError::Other(
            "Only created documents can be deleted.".into(),
        ));
    }

    let linked: i64 =
        sqlx::query_scalar("SELECT count(*) FROM documents WHERE quotation_id = $1 OR invoice_id = $1")
            .bind(document_id)
            .fetch_one(&mut *tx)
            .await?;
    if linked > 0 {
        return Err(AppError::Other(
            "This document is linked to converted documents. Close it instead of deleting it."
                .into(),
        ));
    }

    sqlx::query("DELETE FROM documents WHERE id = $1")
        .bind(document_id)
        .execute(&mut *tx)
        .await?;

    // Removing a converted child leaves its source document without a link, so
    // return the source to "created" (only if this child was the reason it was
    // marked converted).
    if let Some(parent_id) = quotation_id.or(invoice_id) {
        sqlx::query(
            "UPDATE documents SET status = 'created', updated_at = now()
             WHERE id = $1 AND status = 'converted'",
        )
        .bind(parent_id)
        .execute(&mut *tx)
        .await?;
    }

    tx.commit().await?;
    Ok(())
}

#[tauri::command]
pub async fn set_document_status(
    id: String,
    status: String,
    state: State<'_, AppState>,
) -> AppResult<DocumentView> {
    let pool = db::pool(state.inner())?;
    let document_id = parse_uuid(&id)?;
    let next_status = DocumentStatus::parse(&status)?;

    let current: Option<(String, bool)> = sqlx::query_as(
        "SELECT status, EXISTS (
             SELECT 1 FROM documents child
             WHERE child.quotation_id = $1 OR child.invoice_id = $1
         )
         FROM documents WHERE id = $1",
    )
    .bind(document_id)
    .fetch_optional(&pool)
    .await?;
    let (current_status, has_children) =
        current.ok_or_else(|| AppError::Other("Document not found".into()))?;

    if current_status != next_status.as_str() {
        let allowed = match next_status {
            // Converted is derived from a linked document, never set directly.
            DocumentStatus::Converted => false,
            // Closing is always allowed from created or converted.
            DocumentStatus::Closed => true,
            // Reopen a closed document only if it has no converted children.
            DocumentStatus::Created => current_status == "closed" && !has_children,
        };
        if !allowed {
            let message = match next_status {
                DocumentStatus::Converted => {
                    "Documents become converted by creating a linked document.".to_string()
                }
                DocumentStatus::Created => {
                    if current_status == "converted" {
                        "A converted document cannot be reopened. Duplicate it to make changes."
                            .to_string()
                    } else {
                        "Close or remove the linked documents before reopening this one."
                            .to_string()
                    }
                }
                DocumentStatus::Closed => unreachable!(),
            };
            return Err(AppError::Other(message));
        }

        sqlx::query("UPDATE documents SET status = $2, updated_at = now() WHERE id = $1")
            .bind(document_id)
            .bind(next_status.as_str())
            .execute(&pool)
            .await?;
    }

    sqlx::query_as::<_, DocumentView>("SELECT * FROM document_views WHERE id = $1")
        .bind(document_id)
        .fetch_optional(&pool)
        .await?
        .ok_or_else(|| AppError::Other("Document not found".into()))
}

#[tauri::command]
pub async fn duplicate_document(
    id: String,
    state: State<'_, AppState>,
) -> AppResult<DocumentDetail> {
    let pool = db::pool(state.inner())?;
    let source = fetch_detail(&pool, parse_uuid(&id)?).await?;
    let input = DocumentInput {
        kind: DocumentKind::parse(&source.document.kind)?,
        client_id: source.document.client_id.to_string(),
        issue_date: source.document.issue_date.format("%Y-%m-%d").to_string(),
        due_date: source
            .document
            .due_date
            .map(|date| date.format("%Y-%m-%d").to_string()),
        currency: source.document.currency.clone(),
        delivery_type: source.document.delivery_type.clone(),
        status: DocumentStatus::Created,
        notes: clean(source.document.notes),
        terms: clean(source.document.terms),
        lines: source
            .lines
            .into_iter()
            .map(|line| DocumentLineInput {
                item_id: line.item_id.map(|id| id.to_string()),
                part_number: line.part_number,
                description: line.description,
                quantity: line.quantity,
                unit_price_cents: line.unit_price_cents,
            })
            .collect(),
    };
    create_document(input, state).await
}

#[tauri::command]
pub async fn convert_document(
    id: String,
    target: String,
    state: State<'_, AppState>,
) -> AppResult<DocumentDetail> {
    let pool = db::pool(state.inner())?;
    let source = fetch_detail(&pool, parse_uuid(&id)?).await?;
    let target_kind = DocumentKind::parse(&target)?;
    let can_convert = source.document.status == "created"
        || (source.document.status == "converted" && !source.document.has_children);
    if !can_convert {
        return Err(AppError::Other(
            "This document already has a linked document. Remove it before converting again."
                .into(),
        ));
    }

    let expected = match source.document.kind.as_str() {
        "quotation" => DocumentKind::Invoice,
        "invoice" => DocumentKind::Receipt,
        other => {
            return Err(AppError::Other(format!(
                "{other} documents cannot be converted"
            )))
        }
    };
    if target_kind != expected {
        return Err(AppError::Other(format!(
            "A {} can only be converted to a {}",
            source.document.kind,
            expected.as_str()
        )));
    }

    let mut tx = pool.begin().await?;
    let number = next_number(&mut tx, target_kind, Utc::now().year()).await?;
    let new_id = Uuid::new_v4();

    if target_kind == DocumentKind::Invoice {
        sqlx::query(
            "INSERT INTO documents
             (id, kind, number, client_id, quotation_id, issue_date, due_date, status,
              currency, subtotal_cents, total_cents, notes, terms)
             VALUES ($1, 'invoice', $2, $3, $4, CURRENT_DATE, NULL, 'created',
                     'USD', $5, $6, $7, $8)",
        )
        .bind(new_id)
        .bind(number)
        .bind(source.document.client_id)
        .bind(source.document.id)
        .bind(source.document.subtotal_cents)
        .bind(source.document.total_cents)
        .bind(clean(source.document.notes))
        .bind(clean(source.document.terms))
        .execute(&mut *tx)
        .await?;
        sqlx::query("UPDATE documents SET status = 'converted', updated_at = now() WHERE id = $1")
            .bind(source.document.id)
            .execute(&mut *tx)
            .await?;
    } else {
        sqlx::query(
            "INSERT INTO documents
             (id, kind, number, client_id, invoice_id, issue_date, status,
              currency, subtotal_cents, total_cents, notes, terms)
             VALUES ($1, 'receipt', $2, $3, $4, CURRENT_DATE, 'created',
                     'USD', $5, $6, $7, $8)",
        )
        .bind(new_id)
        .bind(number)
        .bind(source.document.client_id)
        .bind(source.document.id)
        .bind(source.document.subtotal_cents)
        .bind(source.document.total_cents)
        .bind(clean(source.document.notes))
        .bind(clean(source.document.terms))
        .execute(&mut *tx)
        .await?;
        sqlx::query("UPDATE documents SET status = 'converted', updated_at = now() WHERE id = $1")
            .bind(source.document.id)
            .execute(&mut *tx)
            .await?;
    }

    let copied_lines: Vec<DocumentLineInput> = source
        .lines
        .into_iter()
        .map(|line| DocumentLineInput {
            item_id: line.item_id.map(|id| id.to_string()),
            part_number: line.part_number,
            description: line.description,
            quantity: line.quantity,
            unit_price_cents: line.unit_price_cents,
        })
        .collect();
    insert_lines(&mut tx, new_id, &copied_lines).await?;
    tx.commit().await?;
    fetch_detail(&pool, new_id).await
}
