ALTER TABLE resources
  ADD COLUMN in_workspace INTEGER NOT NULL DEFAULT 1 CHECK(in_workspace IN (0, 1));
