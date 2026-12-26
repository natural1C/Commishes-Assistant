mod db;

use rusqlite::{Connection, OptionalExtension};
use serde::Serialize;
use std::sync::Mutex;
use tauri::{Manager, State};

pub struct AppState {
    connection: Mutex<Connection>,
}

#[derive(Serialize)]
struct DashboardSummary {
    artworks_total: i64,
    published_last_30_days: i64,
    prepared_total: i64,
    queued_total: i64,
    favorite_total: i64,
    optimal_activity_reference: i64,
}

#[tauri::command]
fn get_database_status(state: State<'_, AppState>) -> Result<serde_json::Value, String> {
    let connection = state
        .connection
        .lock()
        .map_err(|_| "Не удалось получить доступ к базе данных".to_string())?;
    let integrity: String = connection
        .query_row("PRAGMA quick_check", [], |row| row.get(0))
        .map_err(|error| format!("Проверка базы данных завершилась ошибкой: {error}"))?;
    Ok(serde_json::json!({ "ready": integrity == "ok" }))
}

#[tauri::command]
fn get_artwork_folder(state: State<'_, AppState>) -> Result<Option<String>, String> {
    let connection = state
        .connection
        .lock()
        .map_err(|_| "Не удалось получить доступ к базе данных".to_string())?;

    connection
        .query_row(
            "SELECT value FROM app_settings WHERE key = 'artwork_folder'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| format!("Не удалось получить путь к папке с артами: {error}"))
}

#[tauri::command]
fn save_artwork_folder(
    folder_path: String,
    state: State<'_, AppState>,
) -> Result<(), String> {
    if folder_path.trim().is_empty() {
        return Err("Путь к папке не может быть пустым".to_string());
    }

    let connection = state
        .connection
        .lock()
        .map_err(|_| "Не удалось получить доступ к базе данных".to_string())?;

    connection
        .execute(
            "INSERT INTO app_settings (key, value, updated_at)
             VALUES ('artwork_folder', ?1, unixepoch())
             ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = unixepoch()",
            [&folder_path],
        )
        .map_err(|error| format!("Не удалось сохранить путь к папке: {error}"))?;

    Ok(())
}

#[tauri::command]
fn get_dashboard_summary(state: State<'_, AppState>) -> Result<DashboardSummary, String> {
    let connection = state
        .connection
        .lock()
        .map_err(|_| "Не удалось получить доступ к базе данных".to_string())?;

    let artworks_total = count(&connection, "SELECT COUNT(*) FROM artworks WHERE status != 'missing'")?;
    let published_last_30_days = count(
        &connection,
        "SELECT COUNT(*) FROM auctions WHERE published_at IS NOT NULL AND published_at >= unixepoch('now', '-30 days')",
    )?;
    let prepared_total = count(
        &connection,
        "SELECT COUNT(*) FROM auctions WHERE status = 'prepared'",
    )?;
    let queued_total = count(
        &connection,
        "SELECT COUNT(*) FROM auction_queue WHERE status = 'queued'",
    )?;
    let favorite_total = count(
        &connection,
        "SELECT COUNT(*) FROM artworks WHERE is_favorite = 1 AND status != 'missing'",
    )?;
    let optimal_activity_reference = connection
        .query_row(
            "SELECT CAST(value AS INTEGER) FROM app_settings WHERE key = 'optimal_activity_reference'",
            [],
            |row| row.get::<_, i64>(0),
        )
        .unwrap_or(40);

    Ok(DashboardSummary {
        artworks_total,
        published_last_30_days,
        prepared_total,
        queued_total,
        favorite_total,
        optimal_activity_reference,
    })
}

fn count(connection: &Connection, sql: &str) -> Result<i64, String> {
    connection
        .query_row(sql, [], |row| row.get(0))
        .map_err(|error| format!("Не удалось получить статистику: {error}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let database_path = app
                .path()
                .app_data_dir()
                .map_err(|error| std::io::Error::other(format!("Не удалось определить папку приложения: {error}")))?
                .join("commishes-assistant.sqlite3");
            let connection = db::initialize_database(&database_path)
                .map_err(std::io::Error::other)?;
            app.manage(AppState {
                connection: Mutex::new(connection),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_database_status,
            get_dashboard_summary,
            get_artwork_folder,
            save_artwork_folder
        ])
        .run(tauri::generate_context!())
        .expect("ошибка запуска Commishes Assistant");
}