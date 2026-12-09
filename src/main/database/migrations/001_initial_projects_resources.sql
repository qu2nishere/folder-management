CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(trim(name)) > 0),
  description TEXT,
  status TEXT NOT NULL DEFAULT 'PLANNED' CHECK(status IN ('PLANNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'ARCHIVED')),
  root_path TEXT,
  color TEXT,
  is_pinned INTEGER NOT NULL DEFAULT 0 CHECK(is_pinned IN (0, 1)),
  start_date TEXT,
  due_date TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  CHECK(start_date IS NULL OR due_date IS NULL OR due_date >= start_date)
);

CREATE TABLE IF NOT EXISTS resources (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL CHECK(length(trim(name)) > 0),
  type TEXT NOT NULL CHECK(type IN ('FOLDER', 'FILE', 'WORKSPACE', 'GIT_LOCAL', 'URL')),
  target TEXT NOT NULL CHECK(length(trim(target)) > 0),
  description TEXT,
  is_pinned INTEGER NOT NULL DEFAULT 0 CHECK(is_pinned IN (0, 1)),
  availability TEXT NOT NULL DEFAULT 'UNKNOWN' CHECK(availability IN ('UNKNOWN', 'AVAILABLE', 'MISSING', 'INACCESSIBLE')),
  last_checked_at TEXT,
  device_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_projects_status_deleted
  ON projects(status, deleted_at);

CREATE INDEX IF NOT EXISTS idx_resources_project_id
  ON resources(project_id);

CREATE INDEX IF NOT EXISTS idx_resources_availability
  ON resources(availability);
