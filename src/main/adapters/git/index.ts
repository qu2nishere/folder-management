import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';
import { parseGitPorcelainStatus } from '@shared/domain';
import type { GitRepoStatus } from '@shared/types';

const execFileAsync = promisify(execFile);

export interface GitAdapter {
  inspectRepository(repoPath: string): Promise<GitRepoStatus>;
}

export interface SystemGitAdapterOptions {
  timeoutMs?: number;
}

function emptyStatus(
  status: GitRepoStatus['status'],
  message?: string,
): GitRepoStatus {
  return {
    status,
    branch: null,
    isDirty: false,
    changedFilesCount: 0,
    untrackedFilesCount: 0,
    ahead: 0,
    behind: 0,
    checkedAt: new Date().toISOString(),
    message,
  };
}

/**
 * Strictly read-only Git adapter:
 * - Uses `execFile` directly (NO shell interpolation, NO `shell: true`).
 * - Executes ONLY `git status --porcelain=v1 --branch` with a strict timeout.
 */
export function createSystemGitAdapter(
  options: SystemGitAdapterOptions = {},
): GitAdapter {
  const timeoutMs = options.timeoutMs ?? 4000;

  return {
    async inspectRepository(repoPath: string): Promise<GitRepoStatus> {
      const trimmed = repoPath.trim();
      if (!trimmed) {
        return emptyStatus('PATH_MISSING', 'Đường dẫn thư mục trống');
      }

      try {
        const stats = await fs.promises.stat(trimmed);
        if (!stats.isDirectory()) {
          return emptyStatus('PATH_MISSING', 'Đường dẫn không phải thư mục');
        }
      } catch {
        return emptyStatus('PATH_MISSING', 'Thư mục không còn tồn tại trên ổ đĩa');
      }

      try {
        const { stdout } = await execFileAsync(
          'git',
          ['status', '--porcelain=v1', '--branch'],
          {
            cwd: trimmed,
            timeout: timeoutMs,
            windowsHide: true,
            maxBuffer: 512 * 1024,
          },
        );

        return parseGitPorcelainStatus(stdout, new Date().toISOString());
      } catch (error) {
        const err = error as NodeJS.ErrnoException & {
          killed?: boolean;
          stderr?: string;
        };

        if (err.code === 'ENOENT') {
          return emptyStatus('GIT_UNAVAILABLE', 'Không tìm thấy Git CLI trên máy');
        }

        if (err.killed || err.code === 'ETIMEDOUT') {
          return emptyStatus('TIMEOUT', 'Kiểm tra trạng thái Git vượt quá thời gian chờ');
        }

        const stderr = (err.stderr ?? '').toLowerCase();
        if (stderr.includes('not a git repository')) {
          return emptyStatus('NOT_A_REPO', 'Thư mục này không phải Git repository');
        }

        return emptyStatus('ERROR', 'Không thể đọc trạng thái Git');
      }
    },
  };
}
