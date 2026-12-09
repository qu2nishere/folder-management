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
  getMilestoneStatusLabel,
  getProjectStatusLabel,
  getResourceAvailabilityLabel,
  getTaskPriorityLabel,
  getTaskStatusLabel,
  useI18n,
} from '@renderer/lib/i18n';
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
  const { language } = useI18n();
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
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium ${PROJECT_STATUS_STYLES[status]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{getProjectStatusLabel(status, language)}</span>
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
  const { language } = useI18n();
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
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium ${TASK_STATUS_STYLES[status]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{getTaskStatusLabel(status, language)}</span>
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
  const { language } = useI18n();
  const Icon = priority === 'URGENT' ? Flame : Flag;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[priority]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{getTaskPriorityLabel(priority, language)}</span>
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
  const { language } = useI18n();
  const Icon =
    status === 'IN_PROGRESS'
      ? Clock
      : status === 'COMPLETED'
        ? CheckCircle2
        : CircleDashed;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium ${MILESTONE_STATUS_STYLES[status]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{getMilestoneStatusLabel(status, language)}</span>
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
  const { language } = useI18n();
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
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium ${AVAILABILITY_STYLES[availability]}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{getResourceAvailabilityLabel(availability, language)}</span>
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
  const { language } = useI18n();
  const safe: ProgressSummary = progress ?? {
    doneTasks: 0,
    totalValidTasks: 0,
    percent: 0,
    hasTasks: false,
  };

  return (
    <div className={compact ? 'min-w-[140px] space-y-1.5' : 'space-y-1.5'}>
      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
        <span className="font-semibold text-cozy-forest dark:text-cozy-cream">
          {safe.hasTasks
            ? `${safe.percent}%`
            : language === 'en'
              ? '0% • No tasks yet'
              : '0% • Chưa có công việc'}
        </span>
        {safe.hasTasks && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {safe.doneTasks}/{safe.totalValidTasks}{' '}
            {language === 'en' ? 'done' : 'hoàn thành'}
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-valuenow={safe.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className={`w-full overflow-hidden rounded-none bg-cozy-sand/75 dark:bg-slate-800 ${
          compact ? 'h-1.5' : 'h-2'
        }`}
      >
        <div
          className={`h-full rounded-none transition-all duration-300 ${
            safe.percent === 100 && safe.hasTasks ? 'bg-emerald-500' : 'bg-blue-600'
          }`}
          style={{ width: `${safe.percent}%` }}
        />
      </div>
    </div>
  );
}
