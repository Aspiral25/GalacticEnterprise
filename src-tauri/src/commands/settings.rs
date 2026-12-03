use std::{sync::atomic::Ordering, time::Duration};

use serde::Serialize;
use sqlx::postgres::PgPoolOptions;
use tauri::State;

use crate::{
    db,
    error::{AppError, AppResult},
    services::config,
    state::{AppConfig, AppState},
};

/// Bump whenever a new migration is added.
const SCHEMA_VERSION: i32 = 9;

#[derive(Debug, Clone, Serialize)]
pub struct SetupStatus {
    pub configured: bool,
    pub connected: bool,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ConnectionTest {
    pub ok: bool,
    pub host: String,
    pub port: u16,
    pub database: String,
    pub username: String,
    pub message: String,
}

fn status(state: &AppState, message: Option<String>) -> SetupStatus {
    let configured = state
        .config
        .read()
        .map(|config| config.connection_configured)
        .unwrap_or(false);
    let connected = state.is_ready();
    let message = message.or_else(|| state.init_error.read().unwrap().clone());

    SetupStatus {
        configured,
        connected,
        message,
    }
}

async fn connect_and_migrate(url: &str) -> AppResult<sqlx::PgPool> {
    let attempt = tokio::time::timeout(Duration::from_secs(180), async {
        let pool = db::connect(url).await?;
        db::migrate(&pool).await?;
        Ok::<_, AppError>(pool)
    })
    .await;

    match attempt {
        Ok(Ok(pool)) => Ok(pool),
        Ok(Err(err)) => Err(err),
        Err(_) => Err(AppError::Other(
            "Database setup timed out after 180 seconds. Check the connection and try again."
                .to_string(),
        )),
    }
}

async fn probe(connection_string: &str) -> AppResult<ConnectionTest> {
    let info = config::describe_connection(connection_string)?;
    let options = db::parse_options(connection_string)?;

    let attempt = tokio::time::timeout(Duration::from_secs(40), async {
        let pool = PgPoolOptions::new()
            .max_connections(1)
            .acquire_timeout(Duration::from_secs(10))
            .connect_with(options)
            .await?;
        db::ping(&pool).await?;
        Ok::<(), AppError>(())
    })
    .await;

    let (ok, message) = match attempt {
        Ok(Ok(())) => (true, "Connection successful.".to_string()),
        Ok(Err(err)) => (false, err.to_string()),
        Err(_) => (false, "Connection timed out after 40 seconds.".to_string()),
    };

    Ok(ConnectionTest {
        ok,
        host: info.host,
        port: info.port,
        database: info.database,
        username: info.username,
        message,
    })
}

#[tauri::command]
pub fn get_setup_status(state: State<'_, AppState>) -> AppResult<SetupStatus> {
    Ok(status(state.inner(), None))
}

/// Called once on app start: restores the saved connection from the OS keychain.
#[tauri::command]
pub async fn initialize(state: State<'_, AppState>) -> AppResult<SetupStatus> {
    let configured = state
        .config
        .read()
        .map(|config| config.connection_configured)
        .unwrap_or(false);

    if !configured {
        return Ok(status(state.inner(), None));
    }

    *state.init_error.write().unwrap() = None;

    let started = std::time::Instant::now();
    tracing::info!("initialize: reading credential store");
    let secret = config::load_secret();
    tracing::info!(
        "initialize: credential store read took {:?}",
        started.elapsed()
    );

    match secret {
        Ok(Some(url)) => {
            // Avoid duplicate background tasks. A retry should reuse the existing
            // pool instead of replacing it on every refresh.
            if state
                .init_started
                .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                .is_err()
            {
                if state.db.read().unwrap().is_none() {
                    let pool = db::lazy_pool(&url)?;
                    *state.db.write().unwrap() = Some(pool);
                }
                return Ok(status(state.inner(), None));
            }

            // A lazy pool is created instantly; the real connection happens in the
            // background so the window and navigation are never blocked by Neon.
            //
            // Clone into a local first: keeping the read guard alive inside the
            // `match` arms would deadlock when the `None` arm takes the write lock.
            let existing = state.db.read().unwrap().clone();
            let pool = match existing {
                Some(pool) => pool,
                None => {
                    let pool = db::lazy_pool(&url)?;
                    *state.db.write().unwrap() = Some(pool.clone());
                    pool
                }
            };

            let ready = state.ready.clone();
            let error_holder = state.init_error.clone();
            let init_started = state.init_started.clone();
            let config_holder = state.config.clone();
            let config_path = state.config_path.clone();
            let needs_migration = config_holder
                .read()
                .map(|settings| settings.schema_version < SCHEMA_VERSION)
                .unwrap_or(true);

            tauri::async_runtime::spawn(async move {
                tracing::info!("background database setup: task started");
                let attempt = tokio::time::timeout(Duration::from_secs(180), async {
                    tracing::info!("background database setup: pinging database");
                    db::ping(&pool).await?;
                    tracing::info!("background database setup: database reachable");
                    if needs_migration {
                        tracing::info!("schema version is behind — running migrations");
                        db::migrate(&pool).await?;
                        let mut settings = config_holder.write().unwrap();
                        settings.schema_version = SCHEMA_VERSION;
                        config::write_config(&config_path, &settings)?;
                    }

                    let prefix = config_holder
                        .read()
                        .map(|settings| settings.part_number_prefix.clone())
                        .unwrap_or_else(|_| AppConfig::default().part_number_prefix);
                    tracing::info!("background database setup: applying part-number prefix");
                    db::ensure_part_number_prefix(&pool, &prefix).await?;
                    Ok::<(), AppError>(())
                })
                .await;

                match attempt {
                    Ok(Ok(())) => {
                        ready.store(true, Ordering::Relaxed);
                        tracing::info!("database ready");
                    }
                    Ok(Err(err)) => {
                        tracing::error!("background database setup failed: {err}");
                        *error_holder.write().unwrap() = Some(err.to_string());
                        init_started.store(false, Ordering::Relaxed);
                    }
                    Err(_) => {
                        let message =
                            "Database connection timed out after 180 seconds.".to_string();
                        tracing::error!("{message}");
                        *error_holder.write().unwrap() = Some(message);
                        init_started.store(false, Ordering::Relaxed);
                    }
                }
            });

            Ok(status(state.inner(), None))
        }
        Ok(None) => {
            let message =
                "The saved connection was not found in the OS credential store. Please re-enter it."
                    .to_string();
            tracing::error!("{message}");
            *state.init_error.write().unwrap() = Some(message.clone());
            Ok(status(state.inner(), Some(message)))
        }
        Err(err) => {
            tracing::error!("could not read credential store: {err}");
            *state.init_error.write().unwrap() = Some(err.to_string());
            Ok(status(state.inner(), Some(err.to_string())))
        }
    }
}

#[tauri::command]
pub async fn test_connection(connection_string: String) -> AppResult<ConnectionTest> {
    probe(&connection_string).await
}

#[tauri::command]
pub async fn save_connection(
    connection_string: String,
    state: State<'_, AppState>,
) -> AppResult<SetupStatus> {
    let url = connection_string.trim().to_string();
    let result = probe(&url).await?;
    if !result.ok {
        return Err(AppError::InvalidConnection(result.message));
    }

    // Connect and migrate first: never persist a connection that cannot open a
    // working schema. Only swap it into state once everything succeeds.
    let pool = connect_and_migrate(&url).await?;

    let prefix = state
        .config
        .read()
        .map(|settings| settings.part_number_prefix.clone())
        .unwrap_or_else(|_| AppConfig::default().part_number_prefix);
    db::ensure_part_number_prefix(&pool, &prefix).await?;

    config::save_secret(&url)?;

    {
        let mut settings = state.config.write().unwrap();
        settings.connection_configured = true;
        settings.schema_version = SCHEMA_VERSION;
        config::write_config(&state.config_path, &settings)?;
    }

    *state.db.write().unwrap() = Some(pool);
    state.ready.store(true, Ordering::Relaxed);
    state.init_started.store(true, Ordering::Relaxed);
    *state.init_error.write().unwrap() = None;
    Ok(status(state.inner(), None))
}

#[tauri::command]
pub fn clear_connection(state: State<'_, AppState>) -> AppResult<SetupStatus> {
    config::delete_secret()?;

    {
        let mut settings = state.config.write().unwrap();
        settings.connection_configured = false;
        config::write_config(&state.config_path, &settings)?;
    }

    *state.db.write().unwrap() = None;
    state.ready.store(false, Ordering::Relaxed);
    state.init_started.store(false, Ordering::Relaxed);
    *state.init_error.write().unwrap() = None;
    Ok(status(state.inner(), None))
}

#[tauri::command]
pub fn get_connection_info(_state: State<'_, AppState>) -> AppResult<config::ConnectionInfo> {
    match config::load_secret()? {
        Some(url) => config::describe_connection(&url),
        None => Ok(config::ConnectionInfo {
            configured: false,
            host: String::new(),
            port: 5432,
            database: String::new(),
            username: String::new(),
        }),
    }
}

#[tauri::command]
pub fn get_log_path(state: State<'_, AppState>) -> String {
    state
        .config_path
        .parent()
        .unwrap_or(std::path::Path::new("."))
        .join("galactic.log")
        .to_string_lossy()
        .to_string()
}

#[tauri::command]
pub fn get_part_number_prefix(state: State<'_, AppState>) -> String {
    state
        .config
        .read()
        .map(|config| config.part_number_prefix.clone())
        .unwrap_or_else(|_| AppConfig::default().part_number_prefix)
}

#[tauri::command]
pub async fn set_part_number_prefix(
    prefix: String,
    state: State<'_, AppState>,
) -> AppResult<String> {
    let normalized = prefix.trim().to_uppercase();
    if normalized.is_empty()
        || normalized.len() > 10
        || !normalized.chars().all(|ch| ch.is_ascii_alphanumeric())
    {
        return Err(AppError::Other(
            "Part-number prefix must be 1–10 letters or numbers".to_string(),
        ));
    }

    let pool = db::pool(state.inner())?;
    db::ensure_part_number_prefix(&pool, &normalized).await?;

    {
        let mut settings = state.config.write().unwrap();
        settings.part_number_prefix = normalized.clone();
        config::write_config(&state.config_path, &settings)?;
    }

    Ok(normalized)
}
