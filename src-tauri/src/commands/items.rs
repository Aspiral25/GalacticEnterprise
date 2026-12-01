use sqlx::query_as;
use tauri::State;
use uuid::Uuid;

use crate::{
    db,
    domain::{clean, Item, ItemInput},
    error::{AppError, AppResult},
    state::AppState,
};

#[tauri::command]
pub async fn list_items(state: State<'_, AppState>) -> AppResult<Vec<Item>> {
    let pool = db::pool(state.inner())?;
    Ok(
        query_as::<_, Item>("SELECT * FROM items ORDER BY part_number")
            .fetch_all(&pool)
            .await?,
    )
}

#[tauri::command]
pub async fn search_items(query: String, state: State<'_, AppState>) -> AppResult<Vec<Item>> {
    let pool = db::pool(state.inner())?;
    let pattern = format!("%{}%", query.trim());
    Ok(
        query_as::<_, Item>(
            "SELECT * FROM items
             WHERE active
               AND (part_number ILIKE $1 OR name ILIKE $1)
             ORDER BY part_number LIMIT 50",
        )
        .bind(pattern)
        .fetch_all(&pool)
        .await?,
    )
}

#[tauri::command]
pub async fn get_item(id: String, state: State<'_, AppState>) -> AppResult<Item> {
    let pool = db::pool(state.inner())?;
    let uuid = Uuid::parse_str(&id).map_err(|_| AppError::Other("Invalid item id".into()))?;
    query_as::<_, Item>("SELECT * FROM items WHERE id = $1")
        .bind(uuid)
        .fetch_optional(&pool)
        .await?
        .ok_or_else(|| AppError::Other("Item not found".into()))
}

#[tauri::command]
pub async fn create_item(input: ItemInput, state: State<'_, AppState>) -> AppResult<Item> {
    let pool = db::pool(state.inner())?;
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Other("Item name is required".into()));
    }
    if input.unit_price_cents < 0 {
        return Err(AppError::Other("Unit price cannot be negative".into()));
    }
    let unit = clean(Some(input.unit)).unwrap_or_else(|| "pcs".to_string());

    // part_number is filled by the database trigger and returned here.
    Ok(
        query_as::<_, Item>(
            "INSERT INTO items (name, description, unit_price_cents, unit, active)
             VALUES ($1, $2, $3, $4, $5) RETURNING *",
        )
        .bind(name)
        .bind(clean(input.description))
        .bind(input.unit_price_cents)
        .bind(unit)
        .bind(input.active)
        .fetch_one(&pool)
        .await?,
    )
}

#[tauri::command]
pub async fn update_item(
    id: String,
    input: ItemInput,
    state: State<'_, AppState>,
) -> AppResult<Item> {
    let pool = db::pool(state.inner())?;
    let uuid = Uuid::parse_str(&id).map_err(|_| AppError::Other("Invalid item id".into()))?;
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Other("Item name is required".into()));
    }
    if input.unit_price_cents < 0 {
        return Err(AppError::Other("Unit price cannot be negative".into()));
    }
    let unit = clean(Some(input.unit)).unwrap_or_else(|| "pcs".to_string());

    query_as::<_, Item>(
        "UPDATE items
         SET name = $2, description = $3, unit_price_cents = $4,
             unit = $5, active = $6, updated_at = now()
         WHERE id = $1 RETURNING *",
    )
    .bind(uuid)
    .bind(name)
    .bind(clean(input.description))
    .bind(input.unit_price_cents)
    .bind(unit)
    .bind(input.active)
    .fetch_optional(&pool)
    .await?
    .ok_or_else(|| AppError::Other("Item not found".into()))
}

#[tauri::command]
pub async fn set_item_active(
    id: String,
    active: bool,
    state: State<'_, AppState>,
) -> AppResult<Item> {
    let pool = db::pool(state.inner())?;
    let uuid = Uuid::parse_str(&id).map_err(|_| AppError::Other("Invalid item id".into()))?;

    query_as::<_, Item>(
        "UPDATE items SET active = $2, updated_at = now() WHERE id = $1 RETURNING *",
    )
    .bind(uuid)
    .bind(active)
    .fetch_optional(&pool)
    .await?
    .ok_or_else(|| AppError::Other("Item not found".into()))
}
