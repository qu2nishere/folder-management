import { describe, expect, it } from 'vitest';
import {
  formatAcceleratorForDisplay,
  searchQuickAccess,
  validateAccelerator,
} from '@shared/domain';
import { openBatchResourcesSchema } from '@shared/schemas';
import type { Project, Resource, Task } from '@shared/types';

describe('Global Shortcut Accelerator Validation', () => {
  it('accepts valid modifier + main key combinations and normalizes them', () => {
    expect(validateAccelerator('ctrl+alt+p')).toEqual({
      valid: true,
      normalized: 'CommandOrControl+Alt+P',
    });
    expect(validateAccelerator('CommandOrControl+Shift+Space')).toEqual({
      valid: true,
      normalized: 'CommandOrControl+Shift+Space',
    });
    expect(formatAcceleratorForDisplay('CommandOrControl+Alt+P')).toBe('Ctrl+Alt+P');
  });

  it('rejects empty, single-key, duplicate-modifier, or malformed accelerators', () => {
    expect(validateAccelerator('').valid).toBe(false);
    expect(validateAccelerator('P').valid).toBe(false);
    expect(validateAccelerator('Ctrl+Shift').valid).toBe(false);
    expect(validateAccelerator('Ctrl+Ctrl+P').valid).toBe(false);
    expect(validateAccelerator('Ctrl+UnknownKey!').valid).toBe(false);
  });
});

describe('Quick Access Search Ranking', () => {
  const now = '2026-12-09T00:00:00.000Z';
  const projects: Project[] = [
    {
      id: 'p1',
      name: 'Dự án Tài chính',
      description: 'Quản lý thu chi cá nhân',
      status: 'IN_PROGRESS',
      rootPath: 'C:\\Projects\\finance',
      color: '#2563eb',
      isPinned: true,
      startDate: null,
      dueDate: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: 'p2',
      name: 'Archived Old Project',
      description: null,
      status: 'ARCHIVED',
      rootPath: null,
      color: null,
      isPinned: false,
      startDate: null,
      dueDate: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
  ];

  const resources: Resource[] = [
    {
      id: 'r1',
      projectId: 'p1',
      name: 'Tài liệu Thiết kế',
      type: 'FILE',
      target: 'C:\\Projects\\finance\\DESIGN.md',
      description: null,
      isPinned: true,
      availability: 'AVAILABLE',
      lastCheckedAt: now,
      deviceId: 'PC',
      inWorkspace: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
  ];

  const tasks: Task[] = [
    {
      id: 't1',
      projectId: 'p1',
      milestoneId: null,
      categoryId: null,
      title: 'Tối ưu bảng Kanban',
      description: null,
      status: 'TODO',
      priority: 'HIGH',
      dueDate: '2026-12-10',
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
  ];

  it('matches Vietnamese text without diacritics and excludes archived projects', () => {
    const res = searchQuickAccess({
      query: 'tai chinh',
      projects,
      resources,
      tasks,
    });
    expect(res.some((r) => r.kind === 'PROJECT' && r.id === 'p1')).toBe(true);
    expect(res.some((r) => r.id === 'p2')).toBe(false);

    const docRes = searchQuickAccess({
      query: 'thiet ke',
      projects,
      resources,
      tasks,
    });
    expect(docRes[0]).toMatchObject({ kind: 'RESOURCE', id: 'r1' });
  });
});

describe('Workspace Batch Open Schema', () => {
  const validProjectId = '11111111-1111-4111-8111-111111111111';

  it('rejects empty selection and enforces max 15 resources per batch', () => {
    expect(
      openBatchResourcesSchema.safeParse({
        projectId: validProjectId,
        resourceIds: [],
        includeRootFolder: false,
      }).success,
    ).toBe(false);

    const tooMany = Array.from(
      { length: 16 },
      (_, i) => `11111111-1111-4111-8111-1111111111${String(i).padStart(2, '0')}`,
    );
    expect(
      openBatchResourcesSchema.safeParse({
        projectId: validProjectId,
        resourceIds: tooMany,
      }).success,
    ).toBe(false);
  });
});
