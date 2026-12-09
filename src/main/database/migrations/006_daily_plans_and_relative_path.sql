ALTER TABLE resources
  ADD COLUMN is_relative INTEGER NOT NULL DEFAULT 0 CHECK(is_relative IN (0, 1));

CREATE TABLE IF NOT EXISTS daily_plan_items (
  id TEXT PRIMARY KEY,
  plan_date TEXT NOT NULL,
  task_id TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(plan_date, task_id),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_daily_plan_date
  ON daily_plan_items(plan_date, position);
