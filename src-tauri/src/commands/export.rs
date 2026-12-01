use rfd::AsyncFileDialog;

use crate::error::{AppError, AppResult};

#[tauri::command]
pub fn log_frontend_error(message: String) {
    tracing::error!("frontend: {message}");
}

#[tauri::command]
pub async fn save_pdf_bytes(name: String, bytes: Vec<u8>) -> AppResult<Option<String>> {
    tracing::info!("save_pdf_bytes called: {name} ({} bytes)", bytes.len());
    if bytes.is_empty() {
        return Err(AppError::Other("The generated PDF is empty".into()));
    }

    let selected = AsyncFileDialog::new()
        .set_file_name(&name)
        .add_filter("PDF document", &["pdf"])
        .save_file()
        .await;

    match selected {
        Some(file) => {
            let path = file.path().to_path_buf();
            std::fs::write(&path, bytes)
                .map_err(|error| AppError::Other(format!("Could not save PDF: {error}")))?;
            let saved = path.to_string_lossy().to_string();
            tracing::info!("PDF saved: {saved}");
            Ok(Some(saved))
        }
        None => Ok(None),
    }
}
