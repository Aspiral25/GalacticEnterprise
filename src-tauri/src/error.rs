use serde::ser::SerializeStruct;

pub type AppResult<T> = Result<T, AppError>;

#[allow(dead_code)]
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Invalid database connection string: {0}")]
    InvalidConnection(String),

    #[error("Credential store error: {0}")]
    Keyring(String),

    #[error("Configuration error: {0}")]
    Config(String),

    #[error("Database error: {0}")]
    Database(#[from] sqlx::Error),

    #[error("Migration error: {0}")]
    Migration(#[from] sqlx::migrate::MigrateError),

    #[error("{0}")]
    Other(String),
}

impl From<keyring::v1::Error> for AppError {
    fn from(value: keyring::v1::Error) -> Self {
        AppError::Keyring(value.to_string())
    }
}

impl AppError {
    fn code(&self) -> &'static str {
        match self {
            AppError::InvalidConnection(_) => "INVALID_CONNECTION",
            AppError::Keyring(_) => "KEYRING",
            AppError::Config(_) => "CONFIG",
            AppError::Database(_) => "DATABASE",
            AppError::Migration(_) => "MIGRATION",
            AppError::Other(_) => "OTHER",
        }
    }
}

impl serde::Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        let mut state = serializer.serialize_struct("AppError", 2)?;
        state.serialize_field("code", self.code())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}
