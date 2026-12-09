import {
  AlertOctagon,
  Archive,
  Ban,
  CheckCircle2,
  Circle,
  CircleDashed,
  Clock,
  Flag,
  Flame,
  HelpCircle,
  Lock,
  PauseCircle,
  PlayCircle,
  XCircle,
} from 'lucide-react';
import {
  MILESTONE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  RESOURCE_AVAILABILITY_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from '@renderer/lib/format';
import type {
  MilestoneStatus,
  ProgressSummary,
  ProjectStatus,
  ResourceAvailability,
  TaskPriority,
  TaskStatus,
} from '@shared/types';

const PROJECT_STATUS_STYLES: Record<ProjectStatus, string> = {
  PLANNED:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  IN_PROGRESS:
    'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
  ON_HOLD:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
  COMPLETED:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
  ARCHIVED:
    'border-slate-300 bg-slate-200/70 text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400',
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  const Icon =
    status === 'IN_PROGRESS'
      ? Clock
      : status === 'ON_HOLD'
        ? PauseCircle
        : status === 'COMPLETED'
          ? CheckCircle2
          : status === 'ARCHIVED'
            ? Archive
            : CircleDashed;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${PROJECT_STATUS_STYLES[status]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{PROJECT_STATUS_LABELS[status]}</span>
    </span>
  );
}

const TASK_STATUS_STYLES: Record<TaskStatus, string> = {
  TODO: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  IN_PROGRESS:
    'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
  BLOCKED:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
  DONE: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
  CANCELLED:
    'border-slate-300 bg-slate-200/70 text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400',
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  const Icon =
    status === 'IN_PROGRESS'
      ? PlayCircle
      : status === 'BLOCKED'
        ? AlertOctagon
        : status === 'DONE'
          ? CheckCircle2
          : status === 'CANCELLED'
            ? Ban
            : Circle;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${TASK_STATUS_STYLES[status]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{TASK_STATUS_LABELS[status]}</span>
    </span>
  );
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  LOW: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
  MEDIUM:
    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-300',
  HIGH: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/60 dark:text-orange-300',
  URGENT:
    'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300',
};

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const Icon = priority === 'URGENT' ? Flame : Flag;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[priority]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{TASK_PRIORITY_LABELS[priority]}</span>
    </span>
  );
}

const MILESTONE_STATUS_STYLES: Record<MilestoneStatus, string> = {
  PLANNED:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  IN_PROGRESS:
    'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
  COMPLETED:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
};

export function MilestoneStatusBadge({ status }: { status: MilestoneStatus }) {
  const Icon =
    status === 'IN_PROGRESS'
      ? Clock
      : status === 'COMPLETED'
        ? CheckCircle2
        : CircleDashed;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${MILESTONE_STATUS_STYLES[status]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{MILESTONE_STATUS_LABELS[status]}</span>
    </span>
  );
}

const AVAILABILITY_STYLES: Record<ResourceAvailability, string> = {
  AVAILABLE:
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
  MISSING:
    'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300',
  INACCESSIBLE:
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
  UNKNOWN:
    'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function AvailabilityBadge({
  availability,
}: {
  availability: ResourceAvailability;
}) {
  const Icon =
    availability === 'AVAILABLE'
      ? CheckCircle2
      : availability === 'MISSING'
        ? XCircle
        : availability === 'INACCESSIBLE'
          ? Lock
          : HelpCircle;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${AVAILABILITY_STYLES[availability]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{RESOURCE_AVAILABILITY_LABELS[availability]}</span>
    </span>
  );
}

export function ProgressBar({
  progress,
  compact = false,
}: {
  progress?: ProgressSummary;
  compact?: boolean;
}) {
  const safe: ProgressSummary = progress ?? {
    doneTasks: 0,
    totalValidTasks: 0,
    percent: 0,
    hasTasks: false,
  };

  return (
    <div className={compact ? 'min-w-[140px] space-y-1' : 'space-y-1.5'}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-700 dark:text-slate-300">
          {safe.hasTasks ? `${safe.percent}%` : '0% • Chưa có task'}
        </span>
        {safe.hasTasks && (
          <span className="text-slate-500 dark:text-slate-400">
            {safe.doneTasks}/{safe.totalValidTasks} hoàn thành
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-valuenow={safe.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
      >
        <div
          className={`h-full rounded-full transition-all ${
            safe.percent === 100 && safe.hasTasks ? 'bg-emerald-500' : 'bg-blue-600'
          }`}
          style={{ width: `${safe.percent}%` }}
        />
      </div>
    </div>
  );
}
