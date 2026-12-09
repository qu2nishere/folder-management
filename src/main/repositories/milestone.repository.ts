import { resolveDb, type DatabaseSource } from '@main/database';
import { calculateProgressFromCounts } from '@shared/domain';
import type { Milestone, MilestoneStatus } from '@shared/types';

interface MilestoneRow {
  id: string;
  project_id: string;
  name: string;
  description: string | null;
  status: MilestoneStatus;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  done_tasks?: number;
  total_valid_tasks?: number;
}

function mapMilestoneRow(row: MilestoneRow): Milestone {
  const hasCounts =
    typeof row.done_tasks === 'number' && typeof row.total_valid_tasks === 'number';

  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    description: row.description,
    status: row.status,
    dueDate: row.due_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    progress: hasCounts
      ? calculateProgressFromCounts(row.done_tasks!, row.total_valid_tasks!)
      : undefined,
  };
}

export interface InsertMilestoneRecord {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  status: MilestoneStatus;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateMilestoneRecord {
  name?: string;
  description?: string | null;
  status?: MilestoneStatus;
  dueDate?: string | null;
  updatedAt: string;
}

export class MilestoneRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  listAll(): Milestone[] {
    const rows = this.db
      .prepare(
        `
        SELECT
          m.*,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.milestone_id = m.id AND t.deleted_at IS NULL AND t.status = 'DONE'
          ) AS done_tasks,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.milestone_id = m.id AND t.deleted_at IS NULL AND t.status != 'CANCELLED'
          ) AS total_valid_tasks
        FROM milestones m
        INNER JOIN projects p ON p.id = m.project_id
        WHERE m.deleted_at IS NULL AND p.deleted_at IS NULL AND p.status != 'ARCHIVED'
        ORDER BY COALESCE(m.due_date, '9999-12-31') ASC, m.created_at ASC
      `,
      )
      .all() as MilestoneRow[];

    return rows.map(mapMilestoneRow);
  }

  listByProject(projectId: string): Milestone[] {
    const rows = this.db
      .prepare(
        `
        SELECT
          m.*,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.milestone_id = m.id AND t.deleted_at IS NULL AND t.status = 'DONE'
          ) AS done_tasks,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.milestone_id = m.id AND t.deleted_at IS NULL AND t.status != 'CANCELLED'
          ) AS total_valid_tasks
        FROM milestones m
        WHERE m.project_id = ? AND m.deleted_at IS NULL
        ORDER BY COALESCE(m.due_date, '9999-12-31') ASC, m.created_at ASC
      `,
      )
      .all(projectId) as MilestoneRow[];

    return rows.map(mapMilestoneRow);
  }

  findById(id: string): Milestone | null {
    const row = this.db
      .prepare(
        `
        SELECT
          m.*,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.milestone_id = m.id AND t.deleted_at IS NULL AND t.status = 'DONE'
          ) AS done_tasks,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.milestone_id = m.id AND t.deleted_at IS NULL AND t.status != 'CANCELLED'
          ) AS total_valid_tasks
        FROM milestones m
        WHERE m.id = ? AND m.deleted_at IS NULL
      `,
      )
      .get(id) as MilestoneRow | undefined;

    return row ? mapMilestoneRow(row) : null;
  }

  create(record: InsertMilestoneRecord): Milestone {
    this.db
      .prepare(
        `
        INSERT INTO milestones (
          id, project_id, name, description, status, due_date, created_at, updated_at
        ) VALUES (
          @id, @projectId, @name, @description, @status, @dueDate, @createdAt, @updatedAt
        )
      `,
      )
      .run(record);

    return this.findById(record.id)!;
  }

  update(id: string, patch: UpdateMilestoneRecord): Milestone | null {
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
    if (patch.dueDate !== undefined) {
      sets.push('due_date = @dueDate');
      params.dueDate = patch.dueDate;
    }

    const res = this.db
      .prepare(
        `
        UPDATE milestones
        SET ${sets.join(', ')}
        WHERE id = @id AND deleted_at IS NULL
      `,
      )
      .run(params);

    if (res.changes === 0) return null;
    return this.findById(id);
  }

  hardDelete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM milestones WHERE id = ?').run(id);
    return res.changes > 0;
  }
}
