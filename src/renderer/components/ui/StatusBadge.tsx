import {
  Archive,
  CheckCircle2,
  CircleDashed,
  Clock,
  HelpCircle,
  Lock,
  PauseCircle,
  XCircle,
} from 'lucide-react';
import {
  PROJECT_STATUS_LABELS,
  RESOURCE_AVAILABILITY_LABELS,
} from '@renderer/lib/format';
import type { ProjectStatus, ResourceAvailability } from '@shared/types';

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
