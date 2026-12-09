import {
  AlertCircle,
  CheckCircle2,
  GitBranch,
  RefreshCw,
} from 'lucide-react';
import type { GitRepoStatus } from '@shared/types';

interface GitStatusBadgeProps {
  gitStatus: GitRepoStatus | null;
  loading?: boolean;
  hideWhenNotRepo?: boolean;
  onRefresh?: () => void;
}

export function GitStatusBadge({
  gitStatus,
  loading = false,
  hideWhenNotRepo = false,
  onRefresh,
}: GitStatusBadgeProps) {
  if (loading && !gitStatus) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
        <RefreshCw className="h-3 w-3 animate-spin" />
        <span>Đang kiểm tra Git...</span>
      </span>
    );
  }

  if (!gitStatus) return null;
  if (hideWhenNotRepo && gitStatus.status === 'NOT_A_REPO') return null;

  if (gitStatus.status !== 'OK') {
    if (hideWhenNotRepo && gitStatus.status === 'PATH_MISSING') return null;
    const label =
      gitStatus.status === 'NOT_A_REPO'
        ? 'Không phải Git repo'
        : gitStatus.status === 'GIT_UNAVAILABLE'
          ? 'Chưa cài Git'
          : gitStatus.status === 'TIMEOUT'
            ? 'Git timeout'
            : gitStatus.status === 'PATH_MISSING'
              ? 'Thiếu thư mục Git'
              : 'Lỗi đọc Git';

    return (
      <span
        data-testid="git-status-badge"
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
      >
        <AlertCircle className="h-3 w-3" />
        <span>{label}</span>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Kiểm tra lại Git"
            className="ml-0.5 rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-2.5 w-2.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </span>
    );
  }

  const totalDirty = gitStatus.changedFilesCount + gitStatus.untrackedFilesCount;

  return (
    <span
      data-testid="git-status-badge"
      title={
        gitStatus.isDirty
          ? `Changed: ${gitStatus.changedFilesCount}, Untracked: ${gitStatus.untrackedFilesCount}`
          : 'Working tree clean (read-only)'
      }
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
        gitStatus.isDirty
          ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
          : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
      }`}
    >
      <GitBranch className="h-3 w-3 shrink-0" />
      <span className="font-mono font-semibold">{gitStatus.branch ?? 'HEAD'}</span>
      <span className="opacity-70">•</span>
      {gitStatus.isDirty ? (
        <span>Dirty ({totalDirty})</span>
      ) : (
        <span className="inline-flex items-center gap-0.5">
          <CheckCircle2 className="h-3 w-3" />
          <span>Clean</span>
        </span>
      )}
      {(gitStatus.ahead > 0 || gitStatus.behind > 0) && (
        <span className="font-mono text-[10px] opacity-80">
          {gitStatus.ahead > 0 ? `↑${gitStatus.ahead}` : ''}
          {gitStatus.behind > 0 ? `↓${gitStatus.behind}` : ''}
        </span>
      )}
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Kiểm tra lại trạng thái Git"
          className="ml-0.5 rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
        >
          <RefreshCw className={`h-2.5 w-2.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      )}
    </span>
  );
}
