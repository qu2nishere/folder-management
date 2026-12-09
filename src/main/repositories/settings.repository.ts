import { resolveDb, type DatabaseSource } from '@main/database';

interface SettingRow {
  key: string;
  value: string;
  updated_at: string;
}

export class SettingsRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  get(key: string): string | null {
    const row = this.db
      .prepare('SELECT key, value, updated_at FROM settings WHERE key = ?')
      .get(key) as SettingRow | undefined;
    return row ? row.value : null;
  }

  set(key: string, value: string, updatedAt: string): void {
    this.db
      .prepare(
        `
        INSERT INTO settings (key, value, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          value = excluded.value,
          updated_at = excluded.updated_at
      `,
      )
      .run(key, value, updatedAt);
  }

  getAll(): Record<string, string> {
    const rows = this.db
      .prepare('SELECT key, value, updated_at FROM settings')
      .all() as SettingRow[];
    const result: Record<string, string> = {};
    for (const row of rows) {
      result[row.key] = row.value;
    }
    return result;
  }
}
