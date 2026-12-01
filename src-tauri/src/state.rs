use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, RwLock,
    },
};

use sqlx::PgPool;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct AppConfig {
    pub connection_configured: bool,
    pub part_number_prefix: String,
    #[serde(default)]
    pub schema_version: i32,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            connection_configured: false,
            part_number_prefix: "MNY".to_string(),
            schema_version: 0,
        }
    }
}

pub struct AppState {
    pub db: RwLock<Option<PgPool>>,
    pub config: Arc<RwLock<AppConfig>>,
    pub config_path: PathBuf,
    pub ready: Arc<AtomicBool>,
    pub init_started: Arc<AtomicBool>,
    pub init_error: Arc<RwLock<Option<String>>>,
    pub _log_guard: tracing_appender::non_blocking::WorkerGuard,
}

impl AppState {
    pub fn is_ready(&self) -> bool {
        self.ready.load(Ordering::Relaxed)
    }
}

impl AppState {
    pub fn load(app: &AppHandle, log_guard: tracing_appender::non_blocking::WorkerGuard) -> Self {
        let config_path = app
            .path()
            .app_config_dir()
            .unwrap_or_else(|_| PathBuf::from("."))
            .join("settings.json");

        let config = crate::services::config::read_config(&config_path).unwrap_or_else(|err| {
            tracing::warn!("could not read settings.json: {err}");
            AppConfig::default()
        });

        tracing::info!("app config path: {}", config_path.display());

        Self {
            db: RwLock::new(None),
            config: Arc::new(RwLock::new(config)),
            config_path,
            ready: Arc::new(AtomicBool::new(false)),
            init_started: Arc::new(AtomicBool::new(false)),
            init_error: Arc::new(RwLock::new(None)),
            _log_guard: log_guard,
        }
    }
}
