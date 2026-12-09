import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Circle,
  ListChecks,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ProgressBar,
  TaskPriorityBadge,
} from '@renderer/components/ui/StatusBadge';
import { TaskDetailModal } from '@renderer/features/tasks/TaskDetailModal';
import { TaskFormModal } from '@renderer/features/tasks/TaskFormModal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { useI18n } from '@renderer/lib/i18n';
import {
  calculateProgressFromCounts,
  getLocalTodayIso,
  getTaskXpReward,
  isTaskOverdue,
  isTaskToday,
} from '@shared/domain';
import type {
  Category,
  DailyPlanItem,
  DailyPlanSummary,
  Project,
  Task,
  TaskDetail,
  TaskStatus,
} from '@shared/types';

interface DailyPlanningViewProps {
  projects: Project[];
  categories: Category[];
  onDataChanged: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function DailyPlanningView({
  projects,
  categories,
  onDataChanged,
  onNotify,
}: DailyPlanningViewProps) {
  const { t } = useI18n();
  const localToday = getLocalTodayIso();
  const [planDate, setPlanDate] = useState(localToday);
  const [summary, setSummary] = useState<DailyPlanSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<TaskDetail | null>(null);

  const loadPlan = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = unwrapResult(await dataClient.dailyPlan.get({ planDate }));
      setSummary(data);
      const drafts: Record<string, string> = {};
      for (const item of data.items) {
        drafts[item.id] = item.note ?? '';
      }
      setNoteDrafts(drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải kế hoạch ngày');
    } finally {
      setLoading(false);
    }
  }, [planDate]);

  useEffect(() => {
    void loadPlan();
  }, [loadPlan]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  async function handleAddTask(task: Task) {
    setBusy(true);
    try {
      unwrapResult(
        await dataClient.dailyPlan.addTask({
          planDate,
          taskId: task.id,
        }),
      );
      await loadPlan();
      onNotify('success', `Đã thêm "${task.title}" vào kế hoạch ngày ${planDate}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể thêm công việc');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddAllUrgentToday() {
    if (!summary) return;
    const toAdd = summary.candidates.filter(
      (t) => isTaskOverdue(t, planDate) || isTaskToday(t, planDate),
    );
    if (toAdd.length === 0) {
      onNotify('info', 'Không còn công việc hôm nay hoặc quá hạn nào chưa thêm');
      return;
    }

    setBusy(true);
    try {
      for (const task of toAdd) {
        unwrapResult(
          await dataClient.dailyPlan.addTask({
            planDate,
            taskId: task.id,
          }),
        );
      }
      await loadPlan();
      onNotify('success', `Đã thêm ${toAdd.length} công việc vào kế hoạch ngày`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể thêm hàng loạt');
    } finally {
      setBusy(false);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    if (!summary) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= summary.items.length) return;

    const ordered = [...summary.items];
    const [moved] = ordered.splice(index, 1);
    ordered.splice(targetIndex, 0, moved);

    setBusy(true);
    try {
      const updated = unwrapResult(
        await dataClient.dailyPlan.reorder({
          planDate,
          orderedItemIds: ordered.map((i) => i.id),
        }),
      );
      setSummary(updated);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể đổi thứ tự');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveNote(item: DailyPlanItem) {
    const draft = (noteDrafts[item.id] ?? '').trim();
    const existing = (item.note ?? '').trim();
    if (draft === existing) return;

    try {
      unwrapResult(
        await dataClient.dailyPlan.updateItem({
          id: item.id,
          note: draft || null,
        }),
      );
      await loadPlan();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể lưu ghi chú');
    }
  }

  async function handleRemoveItem(item: DailyPlanItem) {
    setBusy(true);
    try {
      unwrapResult(await dataClient.dailyPlan.removeItem(item.id));
      await loadPlan();
      onNotify('info', `Đã gỡ "${item.task.title}" khỏi kế hoạch ngày (task gốc giữ nguyên)`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể gỡ công việc');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleDone(item: DailyPlanItem) {
    const nextStatus: TaskStatus = item.task.status === 'DONE' ? 'TODO' : 'DONE';
    try {
      unwrapResult(
        await dataClient.tasks.update({
          id: item.task.id,
          status: nextStatus,
        }),
      );
      await loadPlan();
      onDataChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể cập nhật trạng thái công việc',
      );
    }
  }

  const planProgress = calculateProgressFromCounts(
    summary?.completedCount ?? 0,
    summary?.totalCount ?? 0,
  );

  const dailyPlanXpEarned = useMemo(
    () =>
      (summary?.items ?? [])
        .filter((i) => i.task.status === 'DONE')
        .reduce((acc, i) => acc + getTaskXpReward(i.task.priority), 0),
    [summary],
  );

  const dailyPlanXpTotal = useMemo(
    () =>
      (summary?.items ?? []).reduce(
        (acc, i) => acc + getTaskXpReward(i.task.priority),
        0,
      ),
    [summary],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            {t('dailyPlanHeading')}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('dailyPlanSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Chọn ngày lập kế hoạch"
            value={planDate}
            onChange={(e) => setPlanDate(e.target.value || localToday)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={() => setPlanDate(localToday)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t('dailyPlanTodayBtn')}
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-cozy-sand bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-cozy-forest dark:text-cozy-cream">
            {t('dailyPlanProgressLabel')} {planDate}
          </span>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-cozy-gold/45 bg-amber-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:border-cozy-gold/35 dark:bg-cozy-gold/15 dark:text-cozy-gold">
              {t('dailyXpLabel')}: {dailyPlanXpEarned} / {dailyPlanXpTotal} XP
            </span>
            <span className="text-slate-500">
              {summary?.completedCount ?? 0}/{summary?.totalCount ?? 0}{' '}
              {t('dailyPlanItemsDone')}
            </span>
          </div>
        </div>
        <ProgressBar progress={planProgress} />
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Selected priority list */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <ListChecks className="h-4 w-4 text-blue-600" />
              <span>
                {t('dailyPlanPriorityList')} ({summary?.items.length ?? 0})
              </span>
            </h2>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : !summary || summary.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-slate-700">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Chưa chọn công việc nào cho ngày {planDate}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Hãy chọn công việc từ cột đề xuất bên phải để lập danh sách ưu tiên hôm nay.
              </p>
            </div>
          ) : (
            <ol className="space-y-2.5" data-testid="daily-plan-list">
              {summary.items.map((item, idx) => {
                const overdue = isTaskOverdue(item.task, planDate);
                const project = item.task.projectId
                  ? projectMap.get(item.task.projectId)
                  : null;

                return (
                  <li
                    key={item.id}
                    data-testid={`daily-plan-item-${item.id}`}
                    className={`rounded-xl border p-3.5 transition ${
                      item.task.status === 'DONE'
                        ? 'border-emerald-200/70 bg-emerald-50/30 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                        : overdue
                          ? 'border-red-200 dark:border-red-900/70'
                          : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {idx + 1}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleToggleDone(item)}
                          aria-label={`Đổi trạng thái hoàn thành ${item.task.title}`}
                          className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600"
                        >
                          {item.task.status === 'DONE' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedTaskId(item.task.id)}
                              className={`text-left text-sm font-semibold hover:text-blue-600 dark:hover:text-blue-400 ${
                                item.task.status === 'DONE'
                                  ? 'text-slate-400 line-through'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {item.task.title}
                            </button>
                            <TaskPriorityBadge priority={item.task.priority} />
                            <span className="rounded-full border border-cozy-gold/45 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800 dark:border-cozy-gold/35 dark:bg-cozy-gold/15 dark:text-cozy-gold">
                              +{getTaskXpReward(item.task.priority)} XP
                            </span>
                            {overdue && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                Quá hạn ({item.task.dueDate})
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span>{project ? project.name : 'Việc cá nhân'}</span>
                            {item.task.dueDate && !overdue && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                Deadline gốc: {item.task.dueDate}
                              </span>
                            )}
                          </div>

                          <input
                            type="text"
                            aria-label={`Ghi chú kế hoạch cho ${item.task.title}`}
                            value={noteDrafts[item.id] ?? ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            onBlur={() => void handleSaveNote(item)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.currentTarget.blur();
                              }
                            }}
                            placeholder="Thêm ghi chú ngắn cho mục tiêu hôm nay (Enter để lưu)..."
                            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          />
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          disabled={busy || idx === 0}
                          onClick={() => void handleMove(idx, -1)}
                          aria-label={`Đẩy lên ${item.task.title}`}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy || idx === summary.items.length - 1}
                          onClick={() => void handleMove(idx, 1)}
                          aria-label={`Đẩy xuống ${item.task.title}`}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemoveItem(item)}
                          aria-label={`Gỡ ${item.task.title} khỏi kế hoạch`}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Candidates pool */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('dailyPlanSuggestions')} ({summary?.candidates.length ?? 0})
            </h2>
            <button
              type="button"
              disabled={busy || !summary || summary.candidates.length === 0}
              onClick={() => void handleAddAllUrgentToday()}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:bg-blue-950/60 dark:text-blue-300"
            >
              <Sparkles className="h-3 w-3" />
              <span>{t('dailyPlanAddAllToday')}</span>
            </button>
          </div>

          {!summary || summary.candidates.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Tất cả công việc đang mở đều đã nằm trong kế hoạch ngày hoặc đã hoàn thành.
            </p>
          ) : (
            <ul className="max-h-[480px] space-y-2 overflow-y-auto pr-0.5">
              {summary.candidates.map((task) => {
                const overdue = isTaskOverdue(task, planDate);
                const dueToday = isTaskToday(task, planDate);
                const project = task.projectId ? projectMap.get(task.projectId) : null;

                return (
                  <li
                    key={task.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                        <TaskPriorityBadge priority={task.priority} />
                        {overdue ? (
                          <span className="font-semibold text-red-600 dark:text-red-400">
                            Quá hạn • {task.dueDate}
                          </span>
                        ) : dueToday ? (
                          <span className="font-semibold text-blue-600 dark:text-blue-400">
                            Hôm nay
                          </span>
                        ) : task.dueDate ? (
                          <span>Hạn {task.dueDate}</span>
                        ) : null}
                        <span>• {project ? project.name : 'Cá nhân'}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAddTask(task)}
                      aria-label={`Thêm ${task.title} vào kế hoạch`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Thêm</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <TaskDetailModal
        taskId={selectedTaskId}
        projects={projects}
        categories={categories}
        onClose={() => setSelectedTaskId(null)}
        onEditTask={(task) => setEditingTask(task)}
        onChanged={() => {
          void loadPlan();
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
          void loadPlan();
          onDataChanged();
          onNotify('success', 'Đã cập nhật công việc');
        }}
        onOpenCategoryManager={() => undefined}
      />
    </div>
  );
}
