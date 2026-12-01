#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod db;
mod domain;
mod error;
mod services;
mod state;

use tauri::Manager;
use tracing_subscriber::prelude::*;

fn main() {
    tauri::Builder::default()
        .on_page_load(|_window, payload| {
            tracing::info!("webview loaded: {}", payload.url());
        })
        .setup(|app| {
            let config_dir = app
                .path()
                .app_config_dir()
                .unwrap_or_else(|_| std::path::PathBuf::from("."));
            std::fs::create_dir_all(&config_dir)?;

            let file_appender = tracing_appender::rolling::never(&config_dir, "galactic.log");
            let (writer, guard) = tracing_appender::non_blocking(file_appender);
            let filter = tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info".into());
            let subscriber = tracing_subscriber::registry()
                .with(filter)
                .with(tracing_subscriber::fmt::layer().with_writer(writer));
            tracing::subscriber::set_global_default(subscriber)?;

            tracing::info!("GalacticEnterprise starting; log file: {:?}", config_dir.join("galactic.log"));
            let state = state::AppState::load(app.handle(), guard);
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::system::app_info,
            commands::settings::get_setup_status,
            commands::settings::initialize,
            commands::settings::test_connection,
            commands::settings::save_connection,
            commands::settings::clear_connection,
            commands::settings::get_connection_info,
            commands::settings::get_part_number_prefix,
            commands::settings::set_part_number_prefix,
            commands::settings::get_log_path,
            commands::clients::list_clients,
            commands::clients::get_client,
            commands::clients::create_client,
            commands::clients::update_client,
            commands::clients::set_client_archived,
            commands::items::list_items,
            commands::items::search_items,
            commands::items::get_item,
            commands::items::create_item,
            commands::items::update_item,
            commands::items::set_item_active,
            commands::parts::list_part_numbers,
            commands::parts::search_part_numbers,
            commands::profile::get_business_profile,
            commands::profile::save_business_profile,
            commands::documents::list_documents,
            commands::documents::get_document,
            commands::documents::get_document_links,
            commands::documents::create_document,
            commands::documents::update_document,
            commands::documents::delete_document,
            commands::documents::set_document_status,
            commands::documents::duplicate_document,
            commands::documents::convert_document,
            commands::dashboard::get_dashboard,
            commands::export::save_pdf_bytes,
            commands::export::log_frontend_error,
        ])
        .run(tauri::generate_context!())
        .expect("error while running GalacticEnterprise");
}
