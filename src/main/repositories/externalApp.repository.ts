import { resolveDb, type DatabaseSource } from '@main/database';
import type { ExternalApp } from '@shared/types';

interface ExternalAppRow {
  id: string;
  name: string;
  executable_path: string;
  supports_folder: number;
  supports_file: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function mapExternalAppRow(row: ExternalAppRow): ExternalApp {
  return {
    id: row.id,
    name: row.name,
    executablePath: row.executable_path,
    source: 'CUSTOM',
    category: 'TOOL',
    supportsFolder: row.supports_folder === 1,
    supportsFile: row.supports_file === 1,
    available: true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface InsertExternalAppRecord {
  id: string;
  name: string;
  executablePath: string;
  supportsFolder: boolean;
  supportsFile: boolean;
  createdAt: string;
  updatedAt: string;
}

export class ExternalAppRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  list(): ExternalApp[] {
    const rows = this.db
      .prepare(
        `
        SELECT *
        FROM external_apps
        WHERE deleted_at IS NULL
        ORDER BY LOWER(name) ASC
      `,
      )
      .all() as ExternalAppRow[];

    return rows.map(mapExternalAppRow);
  }

  findById(id: string): ExternalApp | null {
    const row = this.db
      .prepare(
        `
        SELECT *
        FROM external_apps
        WHERE id = ? AND deleted_at IS NULL
      `,
      )
      .get(id) as ExternalAppRow | undefined;

    return row ? mapExternalAppRow(row) : null;
  }

  findByExecutablePathCaseInsensitive(executablePath: string): ExternalApp | null {
    const row = this.db
      .prepare(
        `
        SELECT *
        FROM external_apps
        WHERE LOWER(executable_path) = LOWER(?) AND deleted_at IS NULL
      `,
      )
      .get(executablePath.trim()) as ExternalAppRow | undefined;

    return row ? mapExternalAppRow(row) : null;
  }

  create(record: InsertExternalAppRecord): ExternalApp {
    this.db
      .prepare(
        `
        INSERT INTO external_apps (
          id, name, executable_path, supports_folder, supports_file, created_at, updated_at
        )
        VALUES (
          @id, @name, @executablePath, @supportsFolder, @supportsFile, @createdAt, @updatedAt
        )
      `,
      )
      .run({
        id: record.id,
        name: record.name,
        executablePath: record.executablePath,
        supportsFolder: record.supportsFolder ? 1 : 0,
        supportsFile: record.supportsFile ? 1 : 0,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      });

    return this.findById(record.id)!;
  }

  hardDelete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM external_apps WHERE id = ?').run(id);
    return res.changes > 0;
  }
}
