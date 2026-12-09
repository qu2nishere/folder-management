import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';

export function resolveMigrationsDir(explicitDir?: string): string {
  if (explicitDir) return explicitDir;

  const candidates = [
    path.resolve(__dirname, 'migrations'),
    path.resolve(__dirname, '../database/migrations'),
    path.resolve(process.cwd(), 'src/main/database/migrations'),
    path.resolve(process.cwd(), 'dist/main/migrations'),
  ];

  for (const dir of candidates) {
    if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
      return dir;
    }
  }

  throw new Error('Migrations directory could not be located');
}

export function runMigrations(db: Database.Database, explicitDir?: string): string[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const migrationsDir = resolveMigrationsDir(explicitDir);
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations')
    .all() as Array<{ version: string }>;
  const appliedSet = new Set(appliedRows.map((row) => row.version));

  const insertMigration = db.prepare(
    'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
  );

  const newlyApplied: string[] = [];

  for (const file of files) {
    if (appliedSet.has(file)) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    const applyOne = db.transaction(() => {
      db.exec(sql);
      insertMigration.run(file, new Date().toISOString());
    });
    applyOne();
    newlyApplied.push(file);
  }

  return newlyApplied;
}
