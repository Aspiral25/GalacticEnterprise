use sqlx::{query_as, query_scalar};
use tauri::State;

use crate::{
    db,
    domain::{DashboardData, DashboardKpis, DashboardPipeline, DocumentView},
    error::AppResult,
    state::AppState,
};

#[tauri::command]
pub async fn get_dashboard(state: State<'_, AppState>) -> AppResult<DashboardData> {
    match build_dashboard(state.inner()).await {
        Ok(data) => Ok(data),
        Err(error) => {
            tracing::error!("dashboard query failed: {error}");
            Err(error)
        }
    }
}

async fn build_dashboard(state: &AppState) -> AppResult<DashboardData> {
    let pool = db::pool(state)?;

    let quotations_not_converted = query_scalar::<_, i64>(
        "SELECT count(*) FROM documents q
         WHERE q.kind = 'quotation'
           AND q.status <> 'closed'
           AND NOT EXISTS (
               SELECT 1 FROM documents i WHERE i.quotation_id = q.id
           )",
    )
    .fetch_one(&pool)
    .await?;

    let invoices_without_receipt = query_scalar::<_, i64>(
        "SELECT count(*) FROM documents i
         WHERE i.kind = 'invoice'
           AND i.status <> 'closed'
           AND NOT EXISTS (
               SELECT 1 FROM documents r WHERE r.invoice_id = i.id
           )",
    )
    .fetch_one(&pool)
    .await?;

    // Receipts reduce the outstanding balance. Deleting a receipt removes the
    // link, so its amount is added back automatically.
    let outstanding_cents = query_scalar::<_, i64>(
        "SELECT COALESCE(SUM(
             i.total_cents - COALESCE((
                 SELECT SUM(r.total_cents)
                 FROM documents r
                 WHERE r.invoice_id = i.id
             ), 0)
         ), 0)::bigint
         FROM documents i
         WHERE i.kind = 'invoice' AND i.status IN ('created', 'converted')",
    )
    .fetch_one(&pool)
    .await?;

    let received_this_month_cents = query_scalar::<_, i64>(
        "SELECT COALESCE(sum(total_cents), 0)::bigint FROM documents
         WHERE kind = 'receipt'
           AND issue_date >= date_trunc('month', CURRENT_DATE)::date",
    )
    .fetch_one(&pool)
    .await?;

    let overdue_count = query_scalar::<_, i64>(
        "SELECT count(*) FROM documents i
         WHERE i.kind = 'invoice'
           AND i.status <> 'closed'
           AND i.due_date IS NOT NULL
           AND i.due_date < CURRENT_DATE
           AND NOT EXISTS (
               SELECT 1 FROM documents r
               WHERE r.invoice_id = i.id
           )",
    )
    .fetch_one(&pool)
    .await?;

    let quotations = query_scalar::<_, i64>(
        "SELECT count(*) FROM documents WHERE kind = 'quotation'",
    )
    .fetch_one(&pool)
    .await?;
    let invoices = query_scalar::<_, i64>(
        "SELECT count(*) FROM documents WHERE kind = 'invoice'",
    )
    .fetch_one(&pool)
    .await?;
    let receipts = query_scalar::<_, i64>(
        "SELECT count(*) FROM documents WHERE kind = 'receipt'",
    )
    .fetch_one(&pool)
    .await?;

    let awaiting_quotations = query_as::<_, DocumentView>(
        "SELECT * FROM document_views
         WHERE kind = 'quotation' AND status <> 'closed'
           AND NOT EXISTS (
               SELECT 1 FROM documents i
               WHERE i.quotation_id = document_views.id
           )
         ORDER BY issue_date DESC LIMIT 5",
    )
    .fetch_all(&pool)
    .await?;

    let awaiting_receipts = query_as::<_, DocumentView>(
        "SELECT dv.* FROM document_views dv
         WHERE dv.kind = 'invoice'
           AND dv.status <> 'closed'
           AND NOT EXISTS (
               SELECT 1 FROM documents r
               WHERE r.invoice_id = dv.id
           )
         ORDER BY dv.issue_date DESC LIMIT 5",
    )
    .fetch_all(&pool)
    .await?;

    let recent_documents = query_as::<_, DocumentView>(
        "SELECT * FROM document_views ORDER BY created_at DESC LIMIT 6",
    )
    .fetch_all(&pool)
    .await?;

    Ok(DashboardData {
        kpis: DashboardKpis {
            quotations_not_converted,
            invoices_without_receipt,
            outstanding_cents,
            received_this_month_cents,
            overdue_count,
        },
        pipeline: DashboardPipeline {
            quotations,
            invoices,
            receipts,
        },
        awaiting_quotations,
        awaiting_receipts,
        recent_documents,
    })
}
