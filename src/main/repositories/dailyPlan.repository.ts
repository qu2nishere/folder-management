import { resolveDb, type DatabaseSource } from '@main/database';
import type {
  DailyPlanItem,
  TaskPriority,
  TaskStatus,
} from '@shared/types';

interface DailyPlanJoinedRow {
  id: string;
  plan_date: string;
  task_id: string;
  position: number;
  note: string | null;
  created_at: string;
  updated_at: string;
  t_project_id: string | null;
  t_milestone_id: string | null;
  t_category_id: string | null;
  t_title: string;
  t_description: string | null;
  t_status: TaskStatus;
  t_priority: TaskPriority;
  t_due_date: string | null;
  t_completed_at: string | null;
  t_created_at: string;
  t_updated_at: string;
  t_deleted_at: string | null;
  t_resource_count: number;
}

function mapRow(row: DailyPlanJoinedRow): DailyPlanItem {
  return {
    id: row.id,
    planDate: row.plan_date,
    taskId: row.task_id,
    position: row.position,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    task: {
      id: row.task_id,
      projectId: row.t_project_id,
      milestoneId: row.t_milestone_id,
      categoryId: row.t_category_id,
      title: row.t_title,
      description: row.t_description,
      status: row.t_status,
      priority: row.t_priority,
      dueDate: row.t_due_date,
      completedAt: row.t_completed_at,
      createdAt: row.t_created_at,
      updatedAt: row.t_updated_at,
      deletedAt: row.t_deleted_at,
      resourceCount: row.t_resource_count,
    },
  };
}

const SELECT_JOINED_SQL = `
  SELECT
    dp.id,
    dp.plan_date,
    dp.task_id,
    dp.position,
    dp.note,
    dp.created_at,
    dp.updated_at,
    t.project_id AS t_project_id,
    t.milestone_id AS t_milestone_id,
    t.category_id AS t_category_id,
    t.title AS t_title,
    t.description AS t_description,
    t.status AS t_status,
    t.priority AS t_priority,
    t.due_date AS t_due_date,
    t.completed_at AS t_completed_at,
    t.created_at AS t_created_at,
    t.updated_at AS t_updated_at,
    t.deleted_at AS t_deleted_at,
    (
      SELECT COUNT(*)
      FROM task_resources tr
      INNER JOIN resources r ON r.id = tr.resource_id
      WHERE tr.task_id = t.id AND r.deleted_at IS NULL
    ) AS t_resource_count
  FROM daily_plan_items dp
  INNER JOIN tasks t ON t.id = dp.task_id
`;

export interface InsertDailyPlanItemRecord {
  id: string;
  planDate: string;
  taskId: string;
  position: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export class DailyPlanRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  listByDate(planDate: string): DailyPlanItem[] {
    const rows = this.db
      .prepare(
        `
        ${SELECT_JOINED_SQL}
        WHERE dp.plan_date = ? AND t.deleted_at IS NULL
        ORDER BY dp.position ASC, dp.created_at ASC
      `,
      )
      .all(planDate) as DailyPlanJoinedRow[];

    return rows.map(mapRow);
  }

  findById(id: string): DailyPlanItem | null {
    const row = this.db
      .prepare(
        `
        ${SELECT_JOINED_SQL}
        WHERE dp.id = ? AND t.deleted_at IS NULL
      `,
      )
      .get(id) as DailyPlanJoinedRow | undefined;

    return row ? mapRow(row) : null;
  }

  findByDateAndTask(planDate: string, taskId: string): DailyPlanItem | null {
    const row = this.db
      .prepare(
        `
        ${SELECT_JOINED_SQL}
        WHERE dp.plan_date = ? AND dp.task_id = ? AND t.deleted_at IS NULL
      `,
      )
      .get(planDate, taskId) as DailyPlanJoinedRow | undefined;

    return row ? mapRow(row) : null;
  }

  getNextPosition(planDate: string): number {
    const row = this.db
      .prepare(
        'SELECT COALESCE(MAX(position), -1) AS max_pos FROM daily_plan_items WHERE plan_date = ?',
      )
      .get(planDate) as { max_pos: number };
    return row.max_pos + 1;
  }

  create(record: InsertDailyPlanItemRecord): DailyPlanItem {
    this.db
      .prepare(
        `
        INSERT INTO daily_plan_items (
          id, plan_date, task_id, position, note, created_at, updated_at
        ) VALUES (
          @id, @planDate, @taskId, @position, @note, @createdAt, @updatedAt
        )
      `,
      )
      .run(record);

    return this.findById(record.id)!;
  }

  update(
    id: string,
    patch: { note?: string | null; position?: number; updatedAt: string },
  ): DailyPlanItem | null {
    const sets: string[] = ['updated_at = @updatedAt'];
    const params: Record<string, unknown> = {
      id,
      updatedAt: patch.updatedAt,
    };

    if (patch.note !== undefined) {
      sets.push('note = @note');
      params.note = patch.note;
    }
    if (patch.position !== undefined) {
      sets.push('position = @position');
      params.position = patch.position;
    }

    const res = this.db
      .prepare(`UPDATE daily_plan_items SET ${sets.join(', ')} WHERE id = @id`)
      .run(params);
    if (res.changes === 0) return null;
    return this.findById(id);
  }

  reorder(planDate: string, orderedItemIds: ReadonlyArray<string>, updatedAt: string): void {
    const runTx = this.db.transaction(() => {
      const stmt = this.db.prepare(
        'UPDATE daily_plan_items SET position = ?, updated_at = ? WHERE id = ? AND plan_date = ?',
      );
      orderedItemIds.forEach((itemId, index) => {
        stmt.run(index, updatedAt, itemId, planDate);
      });
    });
    runTx();
  }

  delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM daily_plan_items WHERE id = ?').run(id);
    return res.changes > 0;
  }
}
