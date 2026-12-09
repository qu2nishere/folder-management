import type { GitRepoStatus } from '../types/domain';

/**
 * Parses `git status --porcelain=v1 --branch` stdout purely without invoking any OS APIs.
 */
export function parseGitPorcelainStatus(
  stdout: string,
  checkedAt: string = new Date().toISOString(),
): GitRepoStatus {
  const lines = stdout
    .split(/\r?\n/)
    .filter((line) => line.length > 0);

  let branch: string | null = null;
  let ahead = 0;
  let behind = 0;
  let changedFilesCount = 0;
  let untrackedFilesCount = 0;

  for (const line of lines) {
    if (line.startsWith('## ')) {
      const header = line.slice(3).trim();

      const aheadMatch = header.match(/ahead (\d+)/);
      const behindMatch = header.match(/behind (\d+)/);
      if (aheadMatch) ahead = Number(aheadMatch[1]);
      if (behindMatch) behind = Number(behindMatch[1]);

      const noCommitsMatch = header.match(/^(?:No commits yet|Initial commit) on (.+)$/);
      if (noCommitsMatch) {
        branch = noCommitsMatch[1].trim();
        continue;
      }

      if (header.startsWith('HEAD (no branch)')) {
        branch = 'HEAD (detached)';
        continue;
      }

      const trackingSplit = header.split('...');
      if (trackingSplit.length > 1) {
        branch = trackingSplit[0].trim();
      } else {
        branch = header.replace(/\s+\[.*\]$/, '').trim();
      }
      continue;
    }

    if (line.startsWith('?? ')) {
      untrackedFilesCount += 1;
    } else if (line.length >= 3) {
      changedFilesCount += 1;
    }
  }

  return {
    status: 'OK',
    branch,
    isDirty: changedFilesCount + untrackedFilesCount > 0,
    changedFilesCount,
    untrackedFilesCount,
    ahead,
    behind,
    checkedAt,
  };
}
