import { resolveDb, type DatabaseSource } from '@main/database';
import type { ScheduleListFilter } from '@shared/schemas';
import type { Schedule } from '@shared/types';

interface ScheduleRow {
  id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  start_at: string;
  end_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function mapScheduleRow(row: ScheduleRow): Schedule {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    startAt: row.start_at,
    endAt: row.end_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export interface InsertScheduleRecord {
  id: string;
  projectId: string | null;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateScheduleRecord {
  projectId?: string | null;
  title?: string;
  description?: string | null;
  startAt?: string;
  endAt?: string;
  updatedAt: string;
}

export class ScheduleRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  list(filter: ScheduleListFilter = {}): Schedule[] {
    const conditions: string[] = ['deleted_at IS NULL'];
    const params: Record<string, unknown> = {};

    if (filter.projectId) {
      conditions.push('project_id = @projectId');
      params.projectId = filter.projectId;
    }

    if (filter.from) {
      // Overlap check: ends after range start
      conditions.push('end_at >= @from');
      params.from = filter.from;
    }

    if (filter.to) {
      // Overlap check: starts before range end
      conditions.push('start_at <= @to');
      params.to = filter.to;
    }

    const rows = this.db
      .prepare(
        `
        SELECT *
        FROM schedules
        WHERE ${conditions.join(' AND ')}
        ORDER BY start_at ASC
      `,
      )
      .all(params) as ScheduleRow[];

    return rows.map(mapScheduleRow);
  }

  findById(id: string): Schedule | null {
    const row = this.db
      .prepare('SELECT * FROM schedules WHERE id = ? AND deleted_at IS NULL')
      .get(id) as ScheduleRow | undefined;

    return row ? mapScheduleRow(row) : null;
  }

  create(record: InsertScheduleRecord): Schedule {
    this.db
      .prepare(
        `
        INSERT INTO schedules (
          id, project_id, title, description, start_at, end_at, created_at, updated_at
        ) VALUES (
          @id, @projectId, @title, @description, @startAt, @endAt, @createdAt, @updatedAt
        )
      `,
      )
      .run(record);

    return this.findById(record.id)!;
  }

  update(id: string, patch: UpdateScheduleRecord): Schedule | null {
    const sets: string[] = ['updated_at = @updatedAt'];
    const params: Record<string, unknown> = {
      id,
      updatedAt: patch.updatedAt,
    };

    if (patch.projectId !== undefined) {
      sets.push('project_id = @projectId');
      params.projectId = patch.projectId;
    }
    if (patch.title !== undefined) {
      sets.push('title = @title');
      params.title = patch.title;
    }
    if (patch.description !== undefined) {
      sets.push('description = @description');
      params.description = patch.description;
    }
    if (patch.startAt !== undefined) {
      sets.push('start_at = @startAt');
      params.startAt = patch.startAt;
    }
    if (patch.endAt !== undefined) {
      sets.push('end_at = @endAt');
      params.endAt = patch.endAt;
    }

    const res = this.db
      .prepare(
        `
        UPDATE schedules
        SET ${sets.join(', ')}
        WHERE id = @id AND deleted_at IS NULL
      `,
      )
      .run(params);

    if (res.changes === 0) return null;
    return this.findById(id);
  }

  hardDelete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM schedules WHERE id = ?').run(id);
    return res.changes > 0;
  }
}
