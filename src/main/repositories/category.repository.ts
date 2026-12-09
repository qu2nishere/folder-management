import { resolveDb, type DatabaseSource } from '@main/database';
import type { Category } from '@shared/types';

interface CategoryRow {
  id: string;
  name: string;
  color: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  task_count?: number;
}

function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    taskCount: typeof row.task_count === 'number' ? row.task_count : undefined,
  };
}

export interface InsertCategoryRecord {
  id: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateCategoryRecord {
  name?: string;
  color?: string | null;
  updatedAt: string;
}

export class CategoryRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  list(): Category[] {
    const rows = this.db
      .prepare(
        `
        SELECT
          c.*,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.category_id = c.id AND t.deleted_at IS NULL
          ) AS task_count
        FROM categories c
        WHERE c.deleted_at IS NULL
        ORDER BY LOWER(c.name) ASC
      `,
      )
      .all() as CategoryRow[];

    return rows.map(mapCategoryRow);
  }

  findById(id: string): Category | null {
    const row = this.db
      .prepare(
        `
        SELECT
          c.*,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.category_id = c.id AND t.deleted_at IS NULL
          ) AS task_count
        FROM categories c
        WHERE c.id = ? AND c.deleted_at IS NULL
      `,
      )
      .get(id) as CategoryRow | undefined;

    return row ? mapCategoryRow(row) : null;
  }

  findByNameCaseInsensitive(name: string): Category | null {
    const row = this.db
      .prepare(
        'SELECT * FROM categories WHERE LOWER(name) = LOWER(?) AND deleted_at IS NULL',
      )
      .get(name.trim()) as CategoryRow | undefined;

    return row ? mapCategoryRow(row) : null;
  }

  create(record: InsertCategoryRecord): Category {
    this.db
      .prepare(
        `
        INSERT INTO categories (id, name, color, created_at, updated_at)
        VALUES (@id, @name, @color, @createdAt, @updatedAt)
      `,
      )
      .run(record);

    return this.findById(record.id)!;
  }

  update(id: string, patch: UpdateCategoryRecord): Category | null {
    const sets: string[] = ['updated_at = @updatedAt'];
    const params: Record<string, unknown> = {
      id,
      updatedAt: patch.updatedAt,
    };

    if (patch.name !== undefined) {
      sets.push('name = @name');
      params.name = patch.name;
    }
    if (patch.color !== undefined) {
      sets.push('color = @color');
      params.color = patch.color;
    }

    const res = this.db
      .prepare(
        `
        UPDATE categories
        SET ${sets.join(', ')}
        WHERE id = @id AND deleted_at IS NULL
      `,
      )
      .run(params);

    if (res.changes === 0) return null;
    return this.findById(id);
  }

  hardDelete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    return res.changes > 0;
  }
}
