import { resolveDb, type DatabaseSource } from '@main/database';
import type { Note } from '@shared/types';

interface NoteRow {
  id: string;
  project_id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function mapNoteRow(row: NoteRow): Note {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

export interface InsertNoteRecord {
  id: string;
  projectId: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateNoteRecord {
  title?: string;
  content?: string;
  updatedAt: string;
}

export class NoteRepository {
  constructor(private readonly dbSource: DatabaseSource) {}

  private get db() {
    return resolveDb(this.dbSource);
  }

  listByProject(projectId: string, search?: string): Note[] {
    const conditions: string[] = ['project_id = @projectId', 'deleted_at IS NULL'];
    const params: Record<string, unknown> = { projectId };

    if (search && search.trim().length > 0) {
      conditions.push('(LOWER(title) LIKE @search OR LOWER(content) LIKE @search)');
      params.search = `%${search.trim().toLowerCase()}%`;
    }

    const rows = this.db
      .prepare(
        `
        SELECT *
        FROM notes
        WHERE ${conditions.join(' AND ')}
        ORDER BY updated_at DESC
      `,
      )
      .all(params) as NoteRow[];

    return rows.map(mapNoteRow);
  }

  findById(id: string): Note | null {
    const row = this.db
      .prepare('SELECT * FROM notes WHERE id = ? AND deleted_at IS NULL')
      .get(id) as NoteRow | undefined;

    return row ? mapNoteRow(row) : null;
  }

  create(record: InsertNoteRecord): Note {
    this.db
      .prepare(
        `
        INSERT INTO notes (id, project_id, title, content, created_at, updated_at)
        VALUES (@id, @projectId, @title, @content, @createdAt, @updatedAt)
      `,
      )
      .run(record);

    return this.findById(record.id)!;
  }

  update(id: string, patch: UpdateNoteRecord): Note | null {
    const sets: string[] = ['updated_at = @updatedAt'];
    const params: Record<string, unknown> = {
      id,
      updatedAt: patch.updatedAt,
    };

    if (patch.title !== undefined) {
      sets.push('title = @title');
      params.title = patch.title;
    }
    if (patch.content !== undefined) {
      sets.push('content = @content');
      params.content = patch.content;
    }

    const res = this.db
      .prepare(
        `
        UPDATE notes
        SET ${sets.join(', ')}
        WHERE id = @id AND deleted_at IS NULL
      `,
      )
      .run(params);

    if (res.changes === 0) return null;
    return this.findById(id);
  }

  hardDelete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM notes WHERE id = ?').run(id);
    return res.changes > 0;
  }
}
