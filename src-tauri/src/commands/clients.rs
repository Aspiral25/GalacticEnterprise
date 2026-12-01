use sqlx::query_as;
use tauri::State;
use uuid::Uuid;

use crate::{
    db,
    domain::{clean, Client, ClientInput},
    error::{AppError, AppResult},
    state::AppState,
};

#[tauri::command]
pub async fn list_clients(state: State<'_, AppState>) -> AppResult<Vec<Client>> {
    let pool = db::pool(state.inner())?;
    Ok(
        query_as::<_, Client>("SELECT * FROM clients ORDER BY archived, lower(name)")
            .fetch_all(&pool)
            .await?,
    )
}

#[tauri::command]
pub async fn get_client(id: String, state: State<'_, AppState>) -> AppResult<Client> {
    let pool = db::pool(state.inner())?;
    let uuid = Uuid::parse_str(&id).map_err(|_| AppError::Other("Invalid client id".into()))?;
    query_as::<_, Client>("SELECT * FROM clients WHERE id = $1")
        .bind(uuid)
        .fetch_optional(&pool)
        .await?
        .ok_or_else(|| AppError::Other("Client not found".into()))
}

#[tauri::command]
pub async fn create_client(
    input: ClientInput,
    state: State<'_, AppState>,
) -> AppResult<Client> {
    let pool = db::pool(state.inner())?;
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Other("Client name is required".into()));
    }

    Ok(
        query_as::<_, Client>(
            "INSERT INTO clients (name, company, email, phone, address, notes)
             VALUES ($1, $2, $3, $4, $5, $6) RETURNING *",
        )
        .bind(name)
        .bind(clean(input.company))
        .bind(clean(input.email))
        .bind(clean(input.phone))
        .bind(clean(input.address))
        .bind(clean(input.notes))
        .fetch_one(&pool)
        .await?,
    )
}

#[tauri::command]
pub async fn update_client(
    id: String,
    input: ClientInput,
    state: State<'_, AppState>,
) -> AppResult<Client> {
    let pool = db::pool(state.inner())?;
    let uuid = Uuid::parse_str(&id).map_err(|_| AppError::Other("Invalid client id".into()))?;
    let name = input.name.trim();
    if name.is_empty() {
        return Err(AppError::Other("Client name is required".into()));
    }

    query_as::<_, Client>(
        "UPDATE clients
         SET name = $2, company = $3, email = $4, phone = $5,
             address = $6, notes = $7, updated_at = now()
         WHERE id = $1 RETURNING *",
    )
    .bind(uuid)
    .bind(name)
    .bind(clean(input.company))
    .bind(clean(input.email))
    .bind(clean(input.phone))
    .bind(clean(input.address))
    .bind(clean(input.notes))
    .fetch_optional(&pool)
    .await?
    .ok_or_else(|| AppError::Other("Client not found".into()))
}

#[tauri::command]
pub async fn set_client_archived(
    id: String,
    archived: bool,
    state: State<'_, AppState>,
) -> AppResult<Client> {
    let pool = db::pool(state.inner())?;
    let uuid = Uuid::parse_str(&id).map_err(|_| AppError::Other("Invalid client id".into()))?;

    query_as::<_, Client>(
        "UPDATE clients SET archived = $2, updated_at = now() WHERE id = $1 RETURNING *",
    )
    .bind(uuid)
    .bind(archived)
    .fetch_optional(&pool)
    .await?
    .ok_or_else(|| AppError::Other("Client not found".into()))
}
