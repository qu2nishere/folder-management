-- Migration 007: External apps for opening project folders & local resources

CREATE TABLE IF NOT EXISTS external_apps (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  executable_path TEXT NOT NULL,
  supports_folder INTEGER NOT NULL DEFAULT 1,
  supports_file INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_external_apps_name
  ON external_apps(name);
