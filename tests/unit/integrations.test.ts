import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeRelativePathIfInside,
  resolveStoredResourceTarget,
} from '@main/adapters/filesystem';
import { parseGitPorcelainStatus } from '@shared/domain';
import { dailyPlanAddTaskSchema, gitStatusInputSchema } from '@shared/schemas';

describe('Git Porcelain Read-Only Parser', () => {
  it('parses clean tracked branch with ahead/behind counts', () => {
    const out = '## main...origin/main [ahead 2, behind 1]\n';
    const res = parseGitPorcelainStatus(out, '2026-12-09T00:00:00.000Z');
    expect(res).toEqual({
      status: 'OK',
      branch: 'main',
      isDirty: false,
      changedFilesCount: 0,
      untrackedFilesCount: 0,
      ahead: 2,
      behind: 1,
      checkedAt: '2026-12-09T00:00:00.000Z',
    });
  });

  it('parses dirty repo with modified, staged, and untracked files', () => {
    const out = [
      '## feat/phase6...origin/feat/phase6',
      ' M src/main/index.ts',
      'A  src/new-file.ts',
      '?? notes.txt',
      '?? draft.md',
    ].join('\n');
    const res = parseGitPorcelainStatus(out, '2026-12-09T00:00:00.000Z');
    expect(res.branch).toBe('feat/phase6');
    expect(res.isDirty).toBe(true);
    expect(res.changedFilesCount).toBe(2);
    expect(res.untrackedFilesCount).toBe(2);
  });

  it('handles unborn branch and detached HEAD cleanly', () => {
    const unborn = parseGitPorcelainStatus('## No commits yet on master\n?? a.txt\n');
    expect(unborn.branch).toBe('master');
    expect(unborn.isDirty).toBe(true);
    expect(unborn.untrackedFilesCount).toBe(1);

    const detached = parseGitPorcelainStatus('## HEAD (no branch)\n');
    expect(detached.branch).toBe('HEAD (detached)');
    expect(detached.isDirty).toBe(false);
  });
});

describe('Relative Path Helpers & Traversal Protection', () => {
  it('computes portable relative paths inside root and rejects paths outside root', () => {
    const root = path.resolve('C:/Projects/Finance App');
    const insideFile = path.resolve('C:/Projects/Finance App/docs/Thiết kế.md');
    const outsideFile = path.resolve('C:/Projects/Other App/secret.md');

    expect(computeRelativePathIfInside(insideFile, root)).toBe('docs/Thiết kế.md');
    expect(computeRelativePathIfInside(root, root)).toBe('.');
    expect(computeRelativePathIfInside(outsideFile, root)).toBeNull();
  });

  it('resolves relative paths against root and blocks path traversal', () => {
    const root = path.resolve('C:/Projects/Finance App');
    const resolved = resolveStoredResourceTarget('docs/DESIGN.md', true, root);
    expect(resolved).toBe(path.resolve(root, 'docs/DESIGN.md'));

    expect(resolveStoredResourceTarget('docs/DESIGN.md', true, null)).toBeNull();

    expect(() =>
      resolveStoredResourceTarget('../../Windows/System32/cmd.exe', true, root),
    ).toThrow(/thoát ra ngoài/i);
  });
});

describe('Phase 6 Zod Schemas', () => {
  it('validates gitStatusInputSchema and dailyPlanAddTaskSchema', () => {
    expect(gitStatusInputSchema.safeParse({}).success).toBe(false);
    expect(
      gitStatusInputSchema.safeParse({
        projectId: '11111111-1111-4111-8111-111111111111',
      }).success,
    ).toBe(true);

    expect(
      dailyPlanAddTaskSchema.safeParse({
        planDate: '2026-12-09',
        taskId: '11111111-1111-4111-8111-111111111111',
      }).success,
    ).toBe(true);
    expect(
      dailyPlanAddTaskSchema.safeParse({
        planDate: '2026-02-31',
        taskId: '11111111-1111-4111-8111-111111111111',
      }).success,
    ).toBe(false);
  });
});
