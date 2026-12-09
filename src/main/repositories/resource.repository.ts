import { resolveDb, type DatabaseSource } from '@main/database';
import type { ResourceListFilterInput } from '@shared/schemas';
import type { Resource, ResourceAvailability, ResourceType } from '@shared/types';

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

export interface InsertResourceRecord {
  id: string;
  projectId: string;
  name: string;
  type: ResourceType;
  target: string;
  description: string | null;
  isPinned: boolean;
  availability: ResourceAvailability;
  lastCheckedAt: string | null;
  deviceId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateResourceRecord {
  name?: string;
  type?: ResourceType;
  target?: string;
  description?: string | null;
  isPinned?: boolean;
  availability?: ResourceAvailability;
  lastCheckedAt?: string | null;
  updatedAt: string;
}

export class ResourceRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  list(filter: ResourceListFilterInput = {}): Resource[] {
    const conditions: string[] = ['deleted_at IS NULL'];
    const params: Record<string, unknown> = {};

    if (filter.projectId) {
      conditions.push('project_id = @projectId');
      params.projectId = filter.projectId;
    }

    if (filter.type && filter.type !== 'ALL') {
      conditions.push('type = @type');
      params.type = filter.type;
    }

    if (filter.availability && filter.availability !== 'ALL') {
      conditions.push('availability = @availability');
      params.availability = filter.availability;
    }

    if (filter.pinnedOnly) {
      conditions.push('is_pinned = 1');
    }

    if (filter.search && filter.search.trim().length > 0) {
      conditions.push(
        '(LOWER(name) LIKE @search OR LOWER(target) LIKE @search OR LOWER(COALESCE(description, "")) LIKE @search)',
      );
      params.search = `%${filter.search.trim().toLowerCase()}%`;
    }

    const sql = `
      SELECT *
      FROM resources
      WHERE ${conditions.join(' AND ')}
      ORDER BY is_pinned DESC, updated_at DESC
    `;

    const rows = this.db.prepare(sql).all(params) as ResourceRow[];
    return rows.map(mapResourceRow);
  }

  findById(id: string): Resource | null {
    const row = this.db
      .prepare('SELECT * FROM resources WHERE id = ? AND deleted_at IS NULL')
      .get(id) as ResourceRow | undefined;

    return row ? mapResourceRow(row) : null;
  }

  create(record: InsertResourceRecord): Resource {
    this.db
      .prepare(
        `
        INSERT INTO resources (
          id, project_id, name, type, target, description, is_pinned,
          availability, last_checked_at, device_id, created_at, updated_at
        ) VALUES (
          @id, @projectId, @name, @type, @target, @description, @isPinned,
          @availability, @lastCheckedAt, @deviceId, @createdAt, @updatedAt
        )
      `,
      )
      .run({
        id: record.id,
        projectId: record.projectId,
        name: record.name,
        type: record.type,
        target: record.target,
        description: record.description,
        isPinned: record.isPinned ? 1 : 0,
        availability: record.availability,
        lastCheckedAt: record.lastCheckedAt,
        deviceId: record.deviceId,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      });

    return this.findById(record.id)!;
  }

  update(id: string, patch: UpdateResourceRecord): Resource | null {
    const sets: string[] = ['updated_at = @updatedAt'];
    const params: Record<string, unknown> = {
      id,
      updatedAt: patch.updatedAt,
    };

    if (patch.name !== undefined) {
      sets.push('name = @name');
      params.name = patch.name;
    }
    if (patch.type !== undefined) {
      sets.push('type = @type');
      params.type = patch.type;
    }
    if (patch.target !== undefined) {
      sets.push('target = @target');
      params.target = patch.target;
    }
    if (patch.description !== undefined) {
      sets.push('description = @description');
      params.description = patch.description;
    }
    if (patch.isPinned !== undefined) {
      sets.push('is_pinned = @isPinned');
      params.isPinned = patch.isPinned ? 1 : 0;
    }
    if (patch.availability !== undefined) {
      sets.push('availability = @availability');
      params.availability = patch.availability;
    }
    if (patch.lastCheckedAt !== undefined) {
      sets.push('last_checked_at = @lastCheckedAt');
      params.lastCheckedAt = patch.lastCheckedAt;
    }

    const result = this.db
      .prepare(
        `
        UPDATE resources
        SET ${sets.join(', ')}
        WHERE id = @id AND deleted_at IS NULL
      `,
      )
      .run(params);

    if (result.changes === 0) return null;
    return this.findById(id);
  }

  hardDelete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM resources WHERE id = ?').run(id);
    return result.changes > 0;
  }
}
