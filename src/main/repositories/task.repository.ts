import { resolveDb, type DatabaseSource } from '@main/database';
import type { TaskListFilter } from '@shared/schemas';
import type {
  Resource,
  ResourceAvailability,
  ResourceType,
  Task,
  TaskPriority,
  TaskStatus,
} from '@shared/types';

interface TaskRow {
  id: string;
  project_id: string | null;
  milestone_id: string | null;
  category_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  resource_count?: number;
}

interface ResourceRow {
  id: string;
  project_id: string;
  name: string;
  type: ResourceType;
  target: string;
  description: string | null;
  is_pinned: number;
  availability: ResourceAvailability;
  last_checked_at: string | null;
  device_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function mapTaskRow(row: TaskRow): Task {
  return {
    id: row.id,
    projectId: row.project_id,
    milestoneId: row.milestone_id,
    categoryId: row.category_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    resourceCount: typeof row.resource_count === 'number' ? row.resource_count : undefined,
  };
}

function mapResourceRow(row: ResourceRow): Resource {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    type: row.type,
    target: row.target,
    description: row.description,
    isPinned: row.is_pinned === 1,
    availability: row.availability,
    lastCheckedAt: row.last_checked_at,
    deviceId: row.device_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export interface InsertTaskRecord {
  id: string;
  projectId: string | null;
  milestoneId: string | null;
  categoryId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateTaskRecord {
  projectId?: string | null;
  milestoneId?: string | null;
  categoryId?: string | null;
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  completedAt?: string | null;
  updatedAt: string;
}

const PRIORITY_RANK_SQL =
  "CASE t.priority WHEN 'URGENT' THEN 4 WHEN 'HIGH' THEN 3 WHEN 'MEDIUM' THEN 2 ELSE 1 END";

export class TaskRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  list(filter: TaskListFilter, localTodayIso: string): Task[] {
    const conditions: string[] = ['t.deleted_at IS NULL'];
    const params: Record<string, unknown> = { localToday: localTodayIso };

    if (filter.view === 'TODAY') {
      conditions.push("t.due_date = @localToday AND t.status NOT IN ('DONE', 'CANCELLED')");
    } else if (filter.view === 'OVERDUE') {
      conditions.push(
        "t.due_date IS NOT NULL AND t.due_date < @localToday AND t.status NOT IN ('DONE', 'CANCELLED')",
      );
    } else if (filter.view === 'UPCOMING') {
      conditions.push(
        "t.due_date IS NOT NULL AND t.due_date > @localToday AND t.status NOT IN ('DONE', 'CANCELLED')",
      );
    } else if (filter.view === 'COMPLETED') {
      conditions.push("t.status = 'DONE'");
    }

    if (filter.standaloneOnly) {
      conditions.push('t.project_id IS NULL');
    } else if (filter.projectId) {
      conditions.push('t.project_id = @projectId');
      params.projectId = filter.projectId;
    }

    if (filter.milestoneId) {
      conditions.push('t.milestone_id = @milestoneId');
      params.milestoneId = filter.milestoneId;
    }

    if (filter.categoryId) {
      conditions.push('t.category_id = @categoryId');
      params.categoryId = filter.categoryId;
    }

    if (filter.status && filter.status !== 'ALL') {
      conditions.push('t.status = @status');
      params.status = filter.status;
    }

    if (filter.priority && filter.priority !== 'ALL') {
      conditions.push('t.priority = @priority');
      params.priority = filter.priority;
    }

    if (filter.search && filter.search.trim().length > 0) {
      conditions.push(
        '(LOWER(t.title) LIKE @search OR LOWER(COALESCE(t.description, "")) LIKE @search)',
      );
      params.search = `%${filter.search.trim().toLowerCase()}%`;
    }

    const dir = filter.sortOrder === 'desc' ? 'DESC' : 'ASC';
    let orderClause: string;
    switch (filter.sortBy ?? 'dueDate') {
      case 'priority':
        orderClause = `${PRIORITY_RANK_SQL} ${filter.sortOrder === 'asc' ? 'ASC' : 'DESC'}, COALESCE(t.due_date, '9999-12-31') ASC`;
        break;
      case 'updatedAt':
        orderClause = `t.updated_at ${filter.sortOrder === 'asc' ? 'ASC' : 'DESC'}`;
        break;
      case 'createdAt':
        orderClause = `t.created_at ${filter.sortOrder === 'asc' ? 'ASC' : 'DESC'}`;
        break;
      case 'title':
        orderClause = `LOWER(t.title) ${dir}`;
        break;
      case 'dueDate':
      default:
        orderClause = `CASE WHEN t.status IN ('DONE', 'CANCELLED') THEN 1 ELSE 0 END ASC, COALESCE(t.due_date, '9999-12-31') ${dir}, ${PRIORITY_RANK_SQL} DESC, t.updated_at DESC`;
        break;
    }

    const sql = `
      SELECT
        t.*,
        (
          SELECT COUNT(*)
          FROM task_resources tr
          INNER JOIN resources r ON r.id = tr.resource_id
          WHERE tr.task_id = t.id AND r.deleted_at IS NULL
        ) AS resource_count
      FROM tasks t
      WHERE ${conditions.join(' AND ')}
      ORDER BY ${orderClause}
    `;

    const rows = this.db.prepare(sql).all(params) as TaskRow[];
    return rows.map(mapTaskRow);
  }

  findById(id: string): Task | null {
    const row = this.db
      .prepare(
        `
        SELECT
          t.*,
          (
            SELECT COUNT(*)
            FROM task_resources tr
            INNER JOIN resources r ON r.id = tr.resource_id
            WHERE tr.task_id = t.id AND r.deleted_at IS NULL
          ) AS resource_count
        FROM tasks t
        WHERE t.id = ? AND t.deleted_at IS NULL
      `,
      )
      .get(id) as TaskRow | undefined;

    return row ? mapTaskRow(row) : null;
  }

  listResourcesForTask(taskId: string): Resource[] {
    const rows = this.db
      .prepare(
        `
        SELECT r.*
        FROM resources r
        INNER JOIN task_resources tr ON tr.resource_id = r.id
        WHERE tr.task_id = ? AND r.deleted_at IS NULL
        ORDER BY r.is_pinned DESC, LOWER(r.name) ASC
      `,
      )
      .all(taskId) as ResourceRow[];

    return rows.map(mapResourceRow);
  }

  create(record: InsertTaskRecord): Task {
    this.db
      .prepare(
        `
        INSERT INTO tasks (
          id, project_id, milestone_id, category_id, title, description,
          status, priority, due_date, completed_at, created_at, updated_at
        ) VALUES (
          @id, @projectId, @milestoneId, @categoryId, @title, @description,
          @status, @priority, @dueDate, @completedAt, @createdAt, @updatedAt
        )
      `,
      )
      .run(record);

    return this.findById(record.id)!;
  }

  update(id: string, patch: UpdateTaskRecord): Task | null {
    const sets: string[] = ['updated_at = @updatedAt'];
    const params: Record<string, unknown> = {
      id,
      updatedAt: patch.updatedAt,
    };

    if (patch.projectId !== undefined) {
      sets.push('project_id = @projectId');
      params.projectId = patch.projectId;
    }
    if (patch.milestoneId !== undefined) {
      sets.push('milestone_id = @milestoneId');
      params.milestoneId = patch.milestoneId;
    }
    if (patch.categoryId !== undefined) {
      sets.push('category_id = @categoryId');
      params.categoryId = patch.categoryId;
    }
    if (patch.title !== undefined) {
      sets.push('title = @title');
      params.title = patch.title;
    }
    if (patch.description !== undefined) {
      sets.push('description = @description');
      params.description = patch.description;
    }
    if (patch.status !== undefined) {
      sets.push('status = @status');
      params.status = patch.status;
    }
    if (patch.priority !== undefined) {
      sets.push('priority = @priority');
      params.priority = patch.priority;
    }
    if (patch.dueDate !== undefined) {
      sets.push('due_date = @dueDate');
      params.dueDate = patch.dueDate;
    }
    if (patch.completedAt !== undefined) {
      sets.push('completed_at = @completedAt');
      params.completedAt = patch.completedAt;
    }

    const res = this.db
      .prepare(
        `
        UPDATE tasks
        SET ${sets.join(', ')}
        WHERE id = @id AND deleted_at IS NULL
      `,
      )
      .run(params);

    if (res.changes === 0) return null;
    return this.findById(id);
  }

  attachResource(taskId: string, resourceId: string, createdAt: string): void {
    this.db
      .prepare(
        `
        INSERT OR IGNORE INTO task_resources (task_id, resource_id, created_at)
        VALUES (?, ?, ?)
      `,
      )
      .run(taskId, resourceId, createdAt);
  }

  detachResource(taskId: string, resourceId: string): boolean {
    const res = this.db
      .prepare('DELETE FROM task_resources WHERE task_id = ? AND resource_id = ?')
      .run(taskId, resourceId);
    return res.changes > 0;
  }

  detachAllResources(taskId: string): void {
    this.db.prepare('DELETE FROM task_resources WHERE task_id = ?').run(taskId);
  }

  hardDelete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
    return res.changes > 0;
  }
}
