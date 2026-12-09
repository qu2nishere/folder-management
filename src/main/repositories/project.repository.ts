import { resolveDb, type DatabaseSource } from '@main/database';
import { calculateProgressFromCounts } from '@shared/domain';
import type { ProjectListFilter } from '@shared/schemas';
import type { Project, ProjectStatus } from '@shared/types';

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  root_path: string | null;
  color: string | null;
  is_pinned: number;
  start_date: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  resource_count?: number;
  done_tasks?: number;
  total_valid_tasks?: number;
}

function mapProjectRow(row: ProjectRow): Project {
  const hasProgressCounts =
    typeof row.done_tasks === 'number' && typeof row.total_valid_tasks === 'number';

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status,
    rootPath: row.root_path,
    color: row.color,
    isPinned: row.is_pinned === 1,
    startDate: row.start_date,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    resourceCount: typeof row.resource_count === 'number' ? row.resource_count : undefined,
    progress: hasProgressCounts
      ? calculateProgressFromCounts(row.done_tasks!, row.total_valid_tasks!)
      : undefined,
  };
}

export interface InsertProjectRecord {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  rootPath: string | null;
  color: string | null;
  isPinned: boolean;
  startDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProjectRecord {
  name?: string;
  description?: string | null;
  status?: ProjectStatus;
  rootPath?: string | null;
  color?: string | null;
  isPinned?: boolean;
  startDate?: string | null;
  dueDate?: string | null;
  updatedAt: string;
}

const SORT_COLUMN_MAP: Record<NonNullable<ProjectListFilter['sortBy']>, string> = {
  updatedAt: 'p.updated_at',
  createdAt: 'p.created_at',
  name: 'LOWER(p.name)',
  dueDate: 'COALESCE(p.due_date, "9999-12-31")',
};

export class ProjectRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  list(filter: ProjectListFilter = {}): Project[] {
    const conditions: string[] = ['p.deleted_at IS NULL'];
    const params: Record<string, unknown> = {};

    if (filter.status && filter.status !== 'ALL') {
      conditions.push('p.status = @status');
      params.status = filter.status;
    } else if (!filter.includeArchived) {
      conditions.push("p.status != 'ARCHIVED'");
    }

    if (filter.search && filter.search.trim().length > 0) {
      conditions.push(
        '(LOWER(p.name) LIKE @search OR LOWER(COALESCE(p.description, "")) LIKE @search)',
      );
      params.search = `%${filter.search.trim().toLowerCase()}%`;
    }

    const sortColumn = SORT_COLUMN_MAP[filter.sortBy ?? 'updatedAt'];
    const sortDirection = filter.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const sql = `
      SELECT
        p.*,
        (
          SELECT COUNT(*)
          FROM resources r
          WHERE r.project_id = p.id AND r.deleted_at IS NULL
        ) AS resource_count,
        (
          SELECT COUNT(*)
          FROM tasks t
          WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status = 'DONE'
        ) AS done_tasks,
        (
          SELECT COUNT(*)
          FROM tasks t
          WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status != 'CANCELLED'
        ) AS total_valid_tasks
      FROM projects p
      WHERE ${conditions.join(' AND ')}
      ORDER BY p.is_pinned DESC, ${sortColumn} ${sortDirection}
    `;

    const rows = this.db.prepare(sql).all(params) as ProjectRow[];
    return rows.map(mapProjectRow);
  }

  findById(id: string): Project | null {
    const row = this.db
      .prepare(
        `
        SELECT
          p.*,
          (
            SELECT COUNT(*)
            FROM resources r
            WHERE r.project_id = p.id AND r.deleted_at IS NULL
          ) AS resource_count,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status = 'DONE'
          ) AS done_tasks,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status != 'CANCELLED'
          ) AS total_valid_tasks
        FROM projects p
        WHERE p.id = ? AND p.deleted_at IS NULL
      `,
      )
      .get(id) as ProjectRow | undefined;

    return row ? mapProjectRow(row) : null;
  }

  create(record: InsertProjectRecord): Project {
    this.db
      .prepare(
        `
        INSERT INTO projects (
          id, name, description, status, root_path, color, is_pinned,
          start_date, due_date, created_at, updated_at
        ) VALUES (
          @id, @name, @description, @status, @rootPath, @color, @isPinned,
          @startDate, @dueDate, @createdAt, @updatedAt
        )
      `,
      )
      .run({
        id: record.id,
        name: record.name,
        description: record.description,
        status: record.status,
        rootPath: record.rootPath,
        color: record.color,
        isPinned: record.isPinned ? 1 : 0,
        startDate: record.startDate,
        dueDate: record.dueDate,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      });

    return this.findById(record.id)!;
  }

  update(id: string, patch: UpdateProjectRecord): Project | null {
    const sets: string[] = ['updated_at = @updatedAt'];
    const params: Record<string, unknown> = {
      id,
      updatedAt: patch.updatedAt,
    };

    if (patch.name !== undefined) {
      sets.push('name = @name');
      params.name = patch.name;
    }
    if (patch.description !== undefined) {
      sets.push('description = @description');
      params.description = patch.description;
    }
    if (patch.status !== undefined) {
      sets.push('status = @status');
      params.status = patch.status;
    }
    if (patch.rootPath !== undefined) {
      sets.push('root_path = @rootPath');
      params.rootPath = patch.rootPath;
    }
    if (patch.color !== undefined) {
      sets.push('color = @color');
      params.color = patch.color;
    }
    if (patch.isPinned !== undefined) {
      sets.push('is_pinned = @isPinned');
      params.isPinned = patch.isPinned ? 1 : 0;
    }
    if (patch.startDate !== undefined) {
      sets.push('start_date = @startDate');
      params.startDate = patch.startDate;
    }
    if (patch.dueDate !== undefined) {
      sets.push('due_date = @dueDate');
      params.dueDate = patch.dueDate;
    }

    const result = this.db
      .prepare(
        `
        UPDATE projects
        SET ${sets.join(', ')}
        WHERE id = @id AND deleted_at IS NULL
      `,
      )
      .run(params);

    if (result.changes === 0) return null;
    return this.findById(id);
  }

  hardDelete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    return result.changes > 0;
  }
}
