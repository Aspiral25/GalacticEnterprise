use sqlx::query_as;
use tauri::State;

use crate::{db, domain::PartNumber, error::AppResult, state::AppState};

#[tauri::command]
pub async fn list_part_numbers(state: State<'_, AppState>) -> AppResult<Vec<PartNumber>> {
    let pool = db::pool(state.inner())?;
    Ok(query_as::<_, PartNumber>(
        "SELECT i.part_number, i.id AS item_id, i.name, i.description,
                i.unit_price_cents, i.unit, i.active,
                (SELECT count(DISTINCT dl.document_id) FROM document_lines dl WHERE dl.part_number = i.part_number) AS usage_count
         FROM items i
         ORDER BY i.part_number",
    )
    .fetch_all(&pool)
    .await?)
}

#[tauri::command]
pub async fn search_part_numbers(
    query: String,
    state: State<'_, AppState>,
) -> AppResult<Vec<PartNumber>> {
    let pool = db::pool(state.inner())?;
    let pattern = format!("%{}%", query.trim());
    Ok(query_as::<_, PartNumber>(
        "SELECT i.part_number, i.id AS item_id, i.name, i.description,
                i.unit_price_cents, i.unit, i.active,
                (SELECT count(DISTINCT dl.document_id) FROM document_lines dl WHERE dl.part_number = i.part_number) AS usage_count
         FROM items i
         WHERE i.active AND (i.part_number ILIKE $1 OR i.name ILIKE $1)
         ORDER BY i.part_number LIMIT 50",
    )
    .bind(pattern)
    .fetch_all(&pool)
    .await?)
}
