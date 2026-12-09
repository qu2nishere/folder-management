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
          <h1 className="text-xl font-bold capitalize text-slate-900 dark:text-slate-100">
            {t('calendarHeading')} — {monthTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {language === 'en'
              ? 'Displays task due dates, project milestones, and personal schedules directly from source data.'
              : 'Hiển thị trực tiếp hạn công việc, cột mốc dự án và lịch cá nhân từ dữ liệu gốc.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Tháng trước"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Hôm nay
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Tháng sau"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingSchedule(null);
              setDefaultDateKey(localToday);
              setScheduleModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm lịch</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-medium text-blue-700 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
          <input
            type="checkbox"
            checked={showTasks}
            onChange={(e) => setShowTasks(e.target.checked)}
            className="rounded border-blue-300 text-blue-600"
          />
          <CheckSquare className="h-3.5 w-3.5" />
          <span>Deadline công việc</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 font-medium text-violet-700 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-300">
          <input
            type="checkbox"
            checked={showMilestones}
            onChange={(e) => setShowMilestones(e.target.checked)}
            className="rounded border-violet-300 text-violet-600"
          />
          <Flag className="h-3.5 w-3.5" />
          <span>Milestone</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-medium text-teal-700 dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300">
          <input
            type="checkbox"
            checked={showSchedules}
            onChange={(e) => setShowSchedules(e.target.checked)}
            className="rounded border-teal-300 text-teal-600"
          />
          <Clock className="h-3.5 w-3.5" />
          <span>Lịch cá nhân</span>
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
          {WEEKDAY_HEADERS.map((day) => (
            <div key={day} className="py-2">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
          {gridCells.map((cell) => {
            const dayEvents = eventsByDate.get(cell.dateKey) ?? [];
            return (
              <div
                key={cell.dateKey}
                data-testid={`calendar-day-${cell.dateKey}`}
                className={`group min-h-[112px] p-1.5 transition ${
                  cell.inCurrentMonth
                    ? 'bg-white dark:bg-slate-900'
                    : 'bg-slate-50/70 text-slate-400 dark:bg-slate-950/40 dark:text-slate-600'
                }`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      cell.isToday
                        ? 'bg-blue-600 text-white'
                        : cell.inCurrentMonth
                          ? 'text-slate-700 dark:text-slate-200'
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
                    className="rounded p-0.5 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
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
                          ? 'border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300'
                          : ev.kind === 'MILESTONE'
                            ? 'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-300'
                            : isOverdueTask
                              ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                              : isDoneTask
                                ? 'border-slate-200 bg-slate-100 text-slate-500 line-through dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                : 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300';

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
