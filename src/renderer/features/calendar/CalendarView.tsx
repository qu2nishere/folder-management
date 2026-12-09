import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Plus,
} from 'lucide-react';
import { TaskDetailModal } from '@renderer/features/tasks/TaskDetailModal';
import { TaskFormModal } from '@renderer/features/tasks/TaskFormModal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { useI18n } from '@renderer/lib/i18n';
import {
  aggregateCalendarEvents,
  buildMonthGrid,
  formatLocalTimeRange,
  getLocalTodayIso,
} from '@shared/domain';
import type {
  CalendarEvent,
  Category,
  Milestone,
  Project,
  Schedule,
  Task,
  TaskDetail,
} from '@shared/types';
import { ScheduleFormModal } from './ScheduleFormModal';

interface CalendarViewProps {
  projects: Project[];
  categories: Category[];
  externalCreateTrigger?: number;
  onOpenProjectMilestone: (projectId: string) => void;
  onDataChanged: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

const WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function CalendarView({
  projects,
  categories,
  externalCreateTrigger = 0,
  onOpenProjectMilestone,
  onDataChanged,
  onNotify,
}: CalendarViewProps) {
  const { t, language } = useI18n();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [monthIndex, setMonthIndex] = useState(today.getMonth());
  const localToday = getLocalTodayIso();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showTasks, setShowTasks] = useState(true);
  const [showMilestones, setShowMilestones] = useState(true);
  const [showSchedules, setShowSchedules] = useState(true);

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [defaultDateKey, setDefaultDateKey] = useState(localToday);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<TaskDetail | null>(null);

  useEffect(() => {
    if (externalCreateTrigger > 0) {
      setEditingSchedule(null);
      setDefaultDateKey(localToday);
      setScheduleModalOpen(true);
    }
  }, [externalCreateTrigger, localToday]);

  const gridCells = useMemo(
    () => buildMonthGrid(year, monthIndex, localToday),
    [year, monthIndex, localToday],
  );

  const loadCalendarData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const firstCell = gridCells[0]?.dateKey ?? localToday;
      const lastCell = gridCells[gridCells.length - 1]?.dateKey ?? localToday;
      const [fy, fm, fd] = firstCell.split('-').map(Number);
      const [ly, lm, ld] = lastCell.split('-').map(Number);

      const fromIso = new Date(fy, fm - 1, fd, 0, 0, 0, 0).toISOString();
      const toIso = new Date(ly, lm - 1, ld, 23, 59, 59, 999).toISOString();

      const [tasksRes, milestonesRes, schedulesRes] = await Promise.all([
        dataClient.tasks.list({ view: 'ALL', localToday }),
        dataClient.milestones.list({}),
        dataClient.schedules.list({ from: fromIso, to: toIso }),
      ]);

      setTasks(unwrapResult(tasksRes));
      setMilestones(unwrapResult(milestonesRes));
      setSchedules(unwrapResult(schedulesRes));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu lịch');
    } finally {
      setLoading(false);
    }
  }, [gridCells, localToday]);

  useEffect(() => {
    void loadCalendarData();
  }, [loadCalendarData]);

  const scheduleMap = useMemo(() => {
    const map = new Map<string, Schedule>();
    for (const s of schedules) map.set(s.id, s);
    return map;
  }, [schedules]);

  const eventsByDate = useMemo(
    () =>
      aggregateCalendarEvents({
        tasks: showTasks ? tasks : [],
        milestones: showMilestones ? milestones : [],
        schedules: showSchedules ? schedules : [],
      }),
    [tasks, milestones, schedules, showTasks, showMilestones, showSchedules],
  );

  const monthTitle = useMemo(() => {
    return new Date(year, monthIndex, 1).toLocaleDateString('vi-VN', {
      month: 'long',
      year: 'numeric',
    });
  }, [year, monthIndex]);

  function handlePrevMonth() {
    if (monthIndex === 0) {
      setYear((y) => y - 1);
      setMonthIndex(11);
    } else {
      setMonthIndex((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (monthIndex === 11) {
      setYear((y) => y + 1);
      setMonthIndex(0);
    } else {
      setMonthIndex((m) => m + 1);
    }
  }

  function handleGoToday() {
    const now = new Date();
    setYear(now.getFullYear());
    setMonthIndex(now.getMonth());
  }

  function handleClickEvent(event: CalendarEvent) {
    if (event.kind === 'TASK') {
      setSelectedTaskId(event.id);
      return;
    }
    if (event.kind === 'MILESTONE' && event.projectId) {
      onOpenProjectMilestone(event.projectId);
      return;
    }
    if (event.kind === 'SCHEDULE') {
      const found = scheduleMap.get(event.id);
      if (found) {
        setEditingSchedule(found);
        setScheduleModalOpen(true);
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight capitalize text-cozy-forest dark:text-cozy-cream">
            {t('calendarHeading')} — {monthTitle}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {language === 'en'
              ? 'Displays task due dates, project milestones, and personal schedules directly from source data.'
              : 'Hiển thị trực tiếp hạn công việc, cột mốc dự án và lịch cá nhân từ dữ liệu gốc.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-9 items-center rounded-xl border border-cozy-sand/90 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Tháng trước"
              className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-cozy-cream hover:text-cozy-forest dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              className="rounded-lg px-3 py-1 text-xs font-semibold text-cozy-forest transition-colors hover:bg-cozy-cream dark:text-cozy-cream dark:hover:bg-slate-800"
            >
              Hôm nay
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Tháng sau"
              className="rounded-lg p-1.5 text-slate-600 transition-colors hover:bg-cozy-cream hover:text-cozy-forest dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-cozy-sage/45 bg-cozy-sage/12 px-3 font-medium text-cozy-forest transition-colors hover:bg-cozy-sage/20 dark:border-cozy-sage/35 dark:bg-cozy-sage/18 dark:text-cozy-cream">
          <input
            type="checkbox"
            checked={showTasks}
            onChange={(e) => setShowTasks(e.target.checked)}
            className="rounded border-cozy-sage"
          />
          <CheckSquare className="h-3.5 w-3.5 text-blue-600 dark:text-cozy-sage" />
          <span>Deadline công việc</span>
        </label>

        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-cozy-gold/45 bg-amber-50 px-3 font-medium text-amber-900 transition-colors hover:bg-amber-100/70 dark:border-cozy-gold/35 dark:bg-cozy-gold/15 dark:text-cozy-gold">
          <input
            type="checkbox"
            checked={showMilestones}
            onChange={(e) => setShowMilestones(e.target.checked)}
            className="rounded border-cozy-gold"
          />
          <Flag className="h-3.5 w-3.5 text-amber-700 dark:text-cozy-gold" />
          <span>Cột mốc</span>
        </label>

        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-sky-300/80 bg-sky-50 px-3 font-medium text-sky-900 transition-colors hover:bg-sky-100/70 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200">
          <input
            type="checkbox"
            checked={showSchedules}
            onChange={(e) => setShowSchedules(e.target.checked)}
            className="rounded border-sky-400"
          />
          <Clock className="h-3.5 w-3.5 text-sky-700 dark:text-sky-300" />
          <span>Lịch cá nhân</span>
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-cozy-sand/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-7 border-b border-cozy-sand/90 bg-cozy-cream/75 text-center text-xs font-semibold text-cozy-forest dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
          {WEEKDAY_HEADERS.map((day) => (
            <div key={day} className="py-2.5">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-cozy-sand/70 dark:divide-slate-800">
          {gridCells.map((cell) => {
            const dayEvents = eventsByDate.get(cell.dateKey) ?? [];
            return (
              <div
                key={cell.dateKey}
                data-testid={`calendar-day-${cell.dateKey}`}
                className={`group min-h-[116px] p-2 transition-colors ${
                  cell.isToday
                    ? 'bg-cozy-sage/8 dark:bg-cozy-sage/10'
                    : cell.inCurrentMonth
                      ? 'bg-white dark:bg-slate-900'
                      : 'bg-cozy-cream/55 text-slate-400 dark:bg-slate-950/40 dark:text-slate-600'
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-sm text-xs font-semibold tabular-nums ${
                      cell.isToday
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : cell.inCurrentMonth
                          ? 'text-cozy-forest dark:text-cozy-cream'
                          : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {cell.dayOfMonth}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingSchedule(null);
                      setDefaultDateKey(cell.dateKey);
                      setScheduleModalOpen(true);
                    }}
                    title={`Thêm lịch ngày ${cell.dateKey}`}
                    aria-label={`Thêm lịch ngày ${cell.dateKey}`}
                    className="rounded-lg p-0.5 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-cozy-sand/50 hover:text-cozy-forest dark:hover:bg-slate-800 dark:hover:text-cozy-cream"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {!loading && (
                  <div className="space-y-1">
                    {dayEvents.map((ev) => {
                      const isOverdueTask =
                        ev.kind === 'TASK' &&
                        ev.status !== 'DONE' &&
                        ev.dateKey < localToday;
                      const isDoneTask = ev.kind === 'TASK' && ev.status === 'DONE';

                      const pillClass =
                        ev.kind === 'SCHEDULE'
                          ? 'border-sky-300/80 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                          : ev.kind === 'MILESTONE'
                            ? 'border-cozy-gold/50 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-cozy-gold/35 dark:bg-cozy-gold/15 dark:text-cozy-gold'
                            : isOverdueTask
                              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                              : isDoneTask
                                ? 'border-cozy-sand bg-cozy-cream/80 text-slate-500 line-through dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                : 'border-cozy-sage/45 bg-cozy-sage/12 text-cozy-forest hover:bg-cozy-sage/22 dark:border-cozy-sage/35 dark:bg-cozy-sage/18 dark:text-cozy-cream';

                      return (
                        <button
                          key={`${ev.kind}-${ev.id}`}
                          type="button"
                          onClick={() => handleClickEvent(ev)}
                          title={ev.title}
                          className={`flex w-full items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-left text-[11px] font-medium transition ${pillClass}`}
                        >
                          {ev.kind === 'SCHEDULE' ? (
                            <Clock className="h-3 w-3 shrink-0" />
                          ) : ev.kind === 'MILESTONE' ? (
                            <Flag className="h-3 w-3 shrink-0" />
                          ) : (
                            <CheckSquare className="h-3 w-3 shrink-0" />
                          )}
                          {ev.kind === 'SCHEDULE' && ev.startAt && ev.endAt && (
                            <span className="shrink-0 opacity-80">
                              {formatLocalTimeRange(ev.startAt, ev.endAt)}
                            </span>
                          )}
                          <span className="truncate">{ev.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <ScheduleFormModal
        open={scheduleModalOpen}
        projects={projects}
        defaultDateKey={defaultDateKey}
        editingSchedule={editingSchedule}
        onClose={() => setScheduleModalOpen(false)}
        onSaved={() => {
          void loadCalendarData();
          onDataChanged();
          onNotify(
            'success',
            editingSchedule ? 'Đã cập nhật lịch cá nhân' : 'Đã tạo lịch cá nhân mới',
          );
        }}
        onDeleted={() => {
          void loadCalendarData();
          onDataChanged();
          onNotify('info', 'Đã xóa sự kiện lịch');
        }}
      />

      <TaskDetailModal
        taskId={selectedTaskId}
        projects={projects}
        categories={categories}
        onClose={() => setSelectedTaskId(null)}
        onEditTask={(task) => setEditingTask(task)}
        onChanged={() => {
          void loadCalendarData();
          onDataChanged();
        }}
        onNotify={onNotify}
      />

      <TaskFormModal
        open={Boolean(editingTask)}
        projects={projects}
        categories={categories}
        editingTask={editingTask}
        onClose={() => setEditingTask(null)}
        onSaved={() => {
          void loadCalendarData();
          onDataChanged();
          onNotify('success', 'Đã cập nhật công việc');
        }}
        onOpenCategoryManager={() => undefined}
      />
    </div>
  );
}
