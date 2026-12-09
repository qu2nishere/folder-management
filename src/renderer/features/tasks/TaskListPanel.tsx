import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  Columns3,
  List,
  Paperclip,
  Pencil,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from '@renderer/components/ui/StatusBadge';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import {
  getTaskPriorityLabel,
  getTaskStatusLabel,
  getTaskViewLabel,
  useI18n,
} from '@renderer/lib/i18n';
import {
  getLocalTodayIso,
  isTaskOverdue,
  matchesTaskView,
} from '@shared/domain';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_VIEWS,
  type Category,
  type Milestone,
  type Project,
  type Task,
  type TaskPriority,
  type TaskStatus,
  type TaskView,
} from '@shared/types';
import { CategoryManagerModal } from './CategoryManagerModal';
import { TaskDetailModal } from './TaskDetailModal';
import { TaskFormModal } from './TaskFormModal';
import { TaskKanbanBoard } from './TaskKanbanBoard';

interface TaskListPanelProps {
  fixedProjectId?: string;
  initialView?: TaskView;
  projects: Project[];
  milestones?: Milestone[];
  categories: Category[];
  searchQuery?: string;
  externalCreateTrigger?: number;
  onTasksChanged: () => void;
  onCategoriesChanged: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function TaskListPanel({
  fixedProjectId,
  initialView = 'ALL',
  projects,
  milestones = [],
  categories,
  searchQuery = '',
  externalCreateTrigger = 0,
  onTasksChanged,
  onCategoriesChanged,
  onNotify,
}: TaskListPanelProps) {
  const { t, language } = useI18n();
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<TaskView>(initialView);
  const [displayMode, setDisplayMode] = useState<'list' | 'kanban'>('list');
  const [showCancelledCol, setShowCancelledCol] = useState(false);

  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [milestoneFilter, setMilestoneFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'ALL'>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);

  const localToday = getLocalTodayIso();

  useEffect(() => {
    if (externalCreateTrigger > 0) {
      setEditingTask(null);
      setFormOpen(true);
    }
  }, [externalCreateTrigger]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = unwrapResult(
        await dataClient.tasks.list({
          projectId: fixedProjectId,
          localToday,
        }),
      );
      setAllTasks(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách công việc');
    } finally {
      setLoading(false);
    }
  }, [fixedProjectId, localToday]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const milestoneMap = useMemo(() => {
    const map = new Map<string, Milestone>();
    for (const m of milestones) map.set(m.id, m);
    return map;
  }, [milestones]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const viewCounts = useMemo(() => {
    const counts: Record<TaskView, number> = {
      ALL: allTasks.length,
      TODAY: 0,
      UPCOMING: 0,
      OVERDUE: 0,
      COMPLETED: 0,
    };
    for (const t of allTasks) {
      if (matchesTaskView(t, 'TODAY', localToday)) counts.TODAY += 1;
      if (matchesTaskView(t, 'UPCOMING', localToday)) counts.UPCOMING += 1;
      if (matchesTaskView(t, 'OVERDUE', localToday)) counts.OVERDUE += 1;
      if (matchesTaskView(t, 'COMPLETED', localToday)) counts.COMPLETED += 1;
    }
    return counts;
  }, [allTasks, localToday]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTasks.filter((task) => {
      if (!matchesTaskView(task, activeView, localToday)) return false;

      if (!fixedProjectId) {
        if (projectFilter === 'STANDALONE' && task.projectId !== null) return false;
        if (
          projectFilter !== 'ALL' &&
          projectFilter !== 'STANDALONE' &&
          task.projectId !== projectFilter
        ) {
          return false;
        }
      }

      if (milestoneFilter !== 'ALL' && task.milestoneId !== milestoneFilter) return false;
      if (categoryFilter !== 'ALL' && task.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'ALL' && task.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && task.priority !== priorityFilter) return false;

      if (q) {
        const hay = `${task.title} ${task.description ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    allTasks,
    activeView,
    localToday,
    fixedProjectId,
    projectFilter,
    milestoneFilter,
    categoryFilter,
    statusFilter,
    priorityFilter,
    searchQuery,
  ]);

  async function handleChangeStatus(task: Task, nextStatus: TaskStatus) {
    try {
      unwrapResult(
        await dataClient.tasks.update({
          id: task.id,
          status: nextStatus,
        }),
      );
      await loadTasks();
      onTasksChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể cập nhật trạng thái công việc',
      );
    }
  }

  async function handleToggleDone(task: Task) {
    const nextStatus: TaskStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    await handleChangeStatus(task, nextStatus);
  }

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      unwrapResult(await dataClient.tasks.delete(confirmDelete.id));
      setConfirmDelete(null);
      await loadTasks();
      onTasksChanged();
      onNotify('success', 'Đã xóa công việc');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa công việc');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Bộ lọc thời gian công việc"
        >
          {TASK_VIEWS.map((view) => {
            const active = activeView === view;
            const isOverdueAlert = view === 'OVERDUE' && viewCounts.OVERDUE > 0;
            return (
              <button
                key={view}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveView(view)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'border border-cozy-sand/90 bg-white text-cozy-forest hover:bg-cozy-cream dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span>{getTaskViewLabel(view, language)}</span>
                <span
                  className={`rounded-sm px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : isOverdueAlert
                        ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                        : 'bg-cozy-cream text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {viewCounts[view]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex h-8 items-center rounded-xl border border-cozy-sand/90 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setDisplayMode('list')}
              aria-label="Xem dạng danh sách"
              aria-pressed={displayMode === 'list'}
              className={`inline-flex h-full items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                displayMode === 'list'
                  ? 'bg-cozy-sage/18 font-semibold text-cozy-forest dark:bg-cozy-sage/22 dark:text-cozy-cream'
                  : 'text-slate-500 hover:text-cozy-forest dark:text-slate-400 dark:hover:text-cozy-cream'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>{t('viewList')}</span>
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('kanban')}
              aria-label="Xem dạng bảng Kanban"
              aria-pressed={displayMode === 'kanban'}
              className={`inline-flex h-full items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                displayMode === 'kanban'
                  ? 'bg-cozy-sage/18 font-semibold text-cozy-forest dark:bg-cozy-sage/22 dark:text-cozy-cream'
                  : 'text-slate-500 hover:text-cozy-forest dark:text-slate-400 dark:hover:text-cozy-cream'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              <span>{t('viewKanban')}</span>
            </button>
          </div>

          {displayMode === 'kanban' && (
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-cozy-sand/90 bg-white px-2.5 text-xs font-medium text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <input
                type="checkbox"
                checked={showCancelledCol}
                onChange={(e) => setShowCancelledCol(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Cột Đã hủy</span>
            </label>
          )}

          <button
            type="button"
            onClick={() => setCategoryModalOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-cozy-sand/90 bg-white px-3 text-xs font-medium text-cozy-forest transition-colors hover:bg-cozy-cream dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Tag className="h-3.5 w-3.5 text-amber-700 dark:text-cozy-gold" />
            <span>Danh mục</span>
          </button>

          {fixedProjectId && (
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm công việc</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!fixedProjectId && (
          <select
            aria-label="Lọc công việc theo dự án"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">Tất cả dự án & cá nhân</option>
            <option value="STANDALONE">Việc cá nhân (Độc lập)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        {fixedProjectId && milestones.length > 0 && (
          <select
            aria-label="Lọc công việc theo milestone"
            value={milestoneFilter}
            onChange={(e) => setMilestoneFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">Tất cả milestone</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Lọc công việc theo danh mục"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="ALL">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc công việc theo trạng thái"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'ALL')}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="ALL">Tất cả trạng thái</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {getTaskStatusLabel(s, language)}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc công việc theo độ ưu tiên"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | 'ALL')}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="ALL">Tất cả độ ưu tiên</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {getTaskPriorityLabel(p, language)}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadTasks()}
            className="rounded-lg bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : displayMode === 'kanban' ? (
        <TaskKanbanBoard
          tasks={filteredTasks}
          localToday={localToday}
          fixedProjectId={fixedProjectId}
          showCancelled={showCancelledCol}
          projectMap={projectMap}
          milestoneMap={milestoneMap}
          categoryMap={categoryMap}
          onChangeStatus={handleChangeStatus}
          onOpenDetail={(taskId) => setSelectedTaskId(taskId)}
          onEditTask={(task) => {
            setEditingTask(task);
            setFormOpen(true);
          }}
          onDeleteTask={(task) => setConfirmDelete(task)}
        />
      ) : filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Chưa có công việc nào trong bộ lọc này
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Thêm công việc mới, gắn deadline và liên kết tài nguyên (Task Context) để làm việc tập trung hơn.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredTasks.map((task) => {
            const overdue = isTaskOverdue(task, localToday);
            const project = task.projectId ? projectMap.get(task.projectId) : null;
            const milestone = task.milestoneId
              ? milestoneMap.get(task.milestoneId)
              : null;
            const category = task.categoryId ? categoryMap.get(task.categoryId) : null;

            return (
              <div
                key={task.id}
                data-testid={`task-item-${task.id}`}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 transition dark:bg-slate-900 ${
                  overdue
                    ? 'border-red-200 dark:border-red-900/70'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => handleToggleDone(task)}
                    aria-label={
                      task.status === 'DONE'
                        ? `Mở lại công việc ${task.title}`
                        : `Đánh dấu hoàn thành ${task.title}`
                    }
                    className="mt-0.5 shrink-0 text-slate-400 transition hover:text-emerald-600"
                  >
                    {task.status === 'DONE' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTaskId(task.id)}
                        className={`text-left text-sm font-semibold hover:text-blue-600 dark:hover:text-blue-400 ${
                          task.status === 'DONE' || task.status === 'CANCELLED'
                            ? 'text-slate-400 line-through dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </button>

                      <TaskStatusBadge status={task.status} />
                      <TaskPriorityBadge priority={task.priority} />

                      {overdue && (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                          <AlertTriangle className="h-3 w-3" />
                          <span>Quá hạn</span>
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {!fixedProjectId &&
                        (project ? (
                          <span className="inline-flex items-center gap-1.5 rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: project.color ?? '#2563eb' }}
                            />
                            {project.name}
                          </span>
                        ) : (
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            Cá nhân
                          </span>
                        ))}

                      {milestone && (
                        <span className="rounded-md border border-cozy-gold/35 bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:border-cozy-gold/30 dark:bg-cozy-gold/15 dark:text-cozy-gold">
                          {milestone.name}
                        </span>
                      )}

                      {category && (
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: category.color ?? '#2563eb' }}
                          />
                          {category.name}
                        </span>
                      )}

                      {task.dueDate && (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            overdue ? 'font-medium text-red-600 dark:text-red-400' : ''
                          }`}
                        >
                          <Calendar className="h-3 w-3" />
                          <span>{task.dueDate}</span>
                        </span>
                      )}

                      {(task.resourceCount ?? 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                        >
                          <Paperclip className="h-3 w-3" />
                          <span>{task.resourceCount} tài nguyên</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedTaskId(task.id)}
                    className="rounded-xl border border-cozy-sand/90 bg-cozy-cream/65 px-2.5 py-1 text-xs font-medium text-cozy-forest transition-colors hover:bg-cozy-sand/50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-cozy-cream dark:hover:bg-slate-800"
                  >
                    {language === 'en' ? 'Details' : 'Chi tiết'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(task);
                      setFormOpen(true);
                    }}
                    aria-label={`Sửa công việc ${task.title}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(task)}
                    aria-label={`Xóa công việc ${task.title}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskFormModal
        open={formOpen}
        fixedProjectId={fixedProjectId}
        projects={projects}
        categories={categories}
        editingTask={editingTask}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          void loadTasks();
          onTasksChanged();
          onNotify(
            'success',
            editingTask ? 'Đã cập nhật công việc' : 'Đã tạo công việc mới',
          );
        }}
        onOpenCategoryManager={() => setCategoryModalOpen(true)}
      />

      <TaskDetailModal
        taskId={selectedTaskId}
        projects={projects}
        categories={categories}
        onClose={() => setSelectedTaskId(null)}
        onEditTask={(task) => {
          setEditingTask(task);
          setFormOpen(true);
        }}
        onChanged={() => {
          void loadTasks();
          onTasksChanged();
        }}
        onNotify={onNotify}
      />

      <CategoryManagerModal
        open={categoryModalOpen}
        categories={categories}
        onClose={() => setCategoryModalOpen(false)}
        onChanged={() => {
          onCategoriesChanged();
          void loadTasks();
        }}
        onNotify={onNotify}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Xóa công việc này?"
        message={`Bạn có chắc muốn xóa công việc "${confirmDelete?.title ?? ''}"?`}
        safetyNote="Xóa công việc chỉ gỡ liên kết Task Context trong ứng dụng và không ảnh hưởng tới tài nguyên hoặc file gốc."
        confirmLabel="Xóa công việc"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
