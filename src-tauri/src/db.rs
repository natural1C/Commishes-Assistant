use rusqlite::Connection;
use std::{fs, path::Path};

const INITIAL_MIGRATION: &str = include_str!("migrations/001_initial.sql");

pub fn initialize_database(path: &Path) -> Result<Connection, String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| format!("Не удалось создать папку базы данных: {error}"))?;
    }

    let connection = Connection::open(path)
        .map_err(|error| format!("Не удалось открыть локальную базу данных: {error}"))?;
    connection
        .pragma_update(None, "foreign_keys", "ON")
        .map_err(|error| format!("Не удалось включить внешние ключи SQLite: {error}"))?;
    connection
        .busy_timeout(std::time::Duration::from_secs(5))
        .map_err(|error| format!("Не удалось настроить SQLite: {error}"))?;

    connection
        .execute_batch(
            "CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY NOT NULL,
                applied_at INTEGER NOT NULL DEFAULT (unixepoch())
            );",
        )
        .map_err(|error| format!("Не удалось подготовить таблицу миграций: {error}"))?;

    let migration_applied: bool = connection
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version = 1)",
            [],
            |row| row.get(0),
        )
        .map_err(|error| format!("Не удалось проверить миграции: {error}"))?;

    if !migration_applied {
        let transaction = connection
            .unchecked_transaction()
            .map_err(|error| format!("Не удалось начать миграцию: {error}"))?;
        transaction
            .execute_batch(INITIAL_MIGRATION)
            .map_err(|error| format!("Ошибка начальной миграции базы данных: {error}"))?;
        transaction
            .execute("INSERT INTO schema_migrations(version) VALUES (1)", [])
            .map_err(|error| format!("Не удалось сохранить версию миграции: {error}"))?;
        transaction
            .commit()
            .map_err(|error| format!("Не удалось завершить миграцию: {error}"))?;
    }

    Ok(connection)
}
