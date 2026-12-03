use std::time::Duration;

use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};

use crate::{error::{AppError, AppResult}, state::AppState};

pub fn pool(state: &AppState) -> AppResult<PgPool> {
    state
        .db
        .read()
        .unwrap()
        .clone()
        .ok_or_else(|| AppError::Other("Database is not connected".to_string()))
}

pub fn parse_options(url: &str) -> AppResult<PgConnectOptions> {
    let trimmed = url.trim();
    if !trimmed.starts_with("postgres://") && !trimmed.starts_with("postgresql://") {
        return Err(crate::error::AppError::InvalidConnection(
            "connection string must start with postgres:// or postgresql://".to_string(),
        ));
    }

    trimmed.parse::<PgConnectOptions>().map(|options| {
        // Disable per-connection prepared-statement caching. Pooled connections
        // (e.g. Neon's transaction pooler) can otherwise reuse a cached plan whose
        // result type changed after a migration altered a view, raising
        // "cached plan must not change result type".
        options.statement_cache_capacity(0)
    }).map_err(|err| {
        crate::error::AppError::InvalidConnection(err.to_string())
    })
}

fn options() -> PgPoolOptions {
    PgPoolOptions::new()
        .max_connections(3)
        .acquire_timeout(Duration::from_secs(30))
}

pub async fn connect(url: &str) -> AppResult<PgPool> {
    let parsed = parse_options(url)?;
    Ok(options().connect_with(parsed).await?)
}

/// Creates a pool without opening a connection. The first query connects on demand,
/// so the UI can render while Neon wakes up.
pub fn lazy_pool(url: &str) -> AppResult<PgPool> {
    let parsed = parse_options(url)?;
    Ok(options().connect_lazy_with(parsed))
}

pub async fn ping(pool: &PgPool) -> AppResult<()> {
    sqlx::query("SELECT 1").execute(pool).await?;
    Ok(())
}

pub async fn migrate(pool: &PgPool) -> AppResult<()> {
    sqlx::migrate!("./src/db/migrations").run(pool).await?;
    Ok(())
}

/// Apply the user-configured part-number prefix to the database sequence.
/// Existing part numbers keep their old prefix; only future numbers change.
pub async fn ensure_part_number_prefix(pool: &PgPool, prefix: &str) -> AppResult<()> {
    sqlx::query(
        "INSERT INTO part_number_sequences (scope, prefix, last_number)
         VALUES ('default', $1, 0)
         ON CONFLICT (scope) DO UPDATE SET prefix = EXCLUDED.prefix",
    )
    .bind(prefix)
    .execute(pool)
    .await?;
    Ok(())
}
