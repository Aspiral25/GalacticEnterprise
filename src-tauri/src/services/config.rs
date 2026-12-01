use std::path::Path;

use keyring::v1::Entry;
use serde::Serialize;
use sqlx::postgres::PgConnectOptions;

use crate::{
    db,
    error::{AppError, AppResult},
    state::AppConfig,
};

const SERVICE: &str = "com.galacticenterprise.app";
const ACCOUNT: &str = "neon-database-url";

#[derive(Debug, Clone, Serialize)]
pub struct ConnectionInfo {
    pub configured: bool,
    pub host: String,
    pub port: u16,
    pub database: String,
    pub username: String,
}

fn entry() -> AppResult<Entry> {
    Ok(Entry::new(SERVICE, ACCOUNT)?)
}

pub fn read_config(path: &Path) -> AppResult<AppConfig> {
    if !path.exists() {
        return Ok(AppConfig::default());
    }
    let raw = std::fs::read_to_string(path).map_err(|err| AppError::Config(err.to_string()))?;
    serde_json::from_str(&raw).map_err(|err| AppError::Config(err.to_string()))
}

pub fn write_config(path: &Path, config: &AppConfig) -> AppResult<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|err| AppError::Config(err.to_string()))?;
    }
    let raw = serde_json::to_string_pretty(config).map_err(|err| AppError::Config(err.to_string()))?;
    std::fs::write(path, raw).map_err(|err| AppError::Config(err.to_string()))
}

pub fn save_secret(url: &str) -> AppResult<()> {
    entry()?.set_password(url)?;
    Ok(())
}

pub fn load_secret() -> AppResult<Option<String>> {
    match entry()?.get_password() {
        Ok(password) => Ok(Some(password)),
        Err(keyring::v1::Error::NoEntry) => Ok(None),
        Err(err) => Err(err.into()),
    }
}

pub fn delete_secret() -> AppResult<()> {
    match entry()?.delete_credential() {
        Ok(()) => Ok(()),
        Err(keyring::v1::Error::NoEntry) => Ok(()),
        Err(err) => Err(err.into()),
    }
}

pub fn describe_connection(url: &str) -> AppResult<ConnectionInfo> {
    let options: PgConnectOptions = db::parse_options(url)?;
    Ok(ConnectionInfo {
        configured: true,
        host: options.get_host().to_string(),
        port: options.get_port(),
        database: options.get_database().unwrap_or("").to_string(),
        username: options.get_username().to_string(),
    })
}
