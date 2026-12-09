import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  Folder,
  FolderGit2,
  FolderKanban,
  Globe,
  Layers,
  ListChecks,
  Pin,
} from 'lucide-react';
import {
  ProgressBar,
  ProjectStatusBadge,
  TaskPriorityBadge,
} from '@renderer/components/ui/StatusBadge';
import { TaskDetailModal } from '@renderer/features/tasks/TaskDetailModal';
import { TaskFormModal } from '@renderer/features/tasks/TaskFormModal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import {
  formatLocalTimeRange,
  getLocalTodayIso,
  toLocalDateKey,
} from '@shared/domain';
import type {
  Category,
  DashboardSummary,
  Project,
  ProjectStatus,
  Resource,
  ResourceType,
  Task,
  TaskDetail,
  TaskView,
} from '@shared/types';

interface DashboardViewProps {
  projects: Project[];
  categories: Category[];
  refreshToken: number;
  onNavigateProjects: (status: ProjectStatus | 'ALL') => void;
  onNavigateTasks: (view: TaskView) => void;
  onNavigateCalendar: () => void;
  onNavigateDailyPlan: () => void;
  onOpenProject: (projectId: string, initialTab?: 'resources' | 'tasks' | 'milestones' | 'notes' | 'overview') => void;
  onDataChanged: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

function ResourceMiniIcon({ type }: { type: ResourceType }) {
  switch (type) {
    case 'FOLDER':
      return <Folder className="h-4 w-4 text-amber-500" />;
    case 'FILE':
      return <FileText className="h-4 w-4 text-blue-500" />;
    case 'WORKSPACE':
      return <Layers className="h-4 w-4 text-violet-500" />;
    case 'GIT_LOCAL':
      return <FolderGit2 className="h-4 w-4 text-orange-500" />;
    case 'URL':
      return <Globe className="h-4 w-4 text-emerald-500" />;
  }
}

export function DashboardView({
  projects,
  categories,
  refreshToken,
  onNavigateProjects,
  onNavigateTasks,
  onNavigateCalendar,
  onNavigateDailyPlan,
  onOpenProject,
  onDataChanged,
  onNotify,
}: DashboardViewProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<TaskDetail | null>(null);

  const localToday = getLocalTodayIso();

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = unwrapResult(
        await dataClient.dashboard.getSummary({ localToday, upcomingDays: 14 }),
      );
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu Dashboard');
    } finally {
      setLoading(false);
    }
  }, [localToday]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, refreshToken]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  async function handleQuickCompleteTask(task: Task) {
    try {
      unwrapResult(
        await dataClient.tasks.update({
          id: task.id,
          status: 'DONE',
        }),
      );
      onNotify('success', `Đã hoàn thành "${task.title}"`);
      await loadSummary();
      onDataChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể cập nhật trạng thái công việc',
      );
    }
  }

  async function handleQuickOpenResource(resource: Resource) {
    const res = await dataClient.resources.open(resource.id);
    if (!res.ok) {
      onNotify('error', res.error.message);
      return;
    }
    onNotify('success', `Đã mở "${resource.name}"`);
  }

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-2 dark:border-slate-800 dark:bg-slate-900" />
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
        <span>{error ?? 'Không có dữ liệu tổng quan'}</span>
        <button
          type="button"
          onClick={() => void loadSummary()}
          className="rounded-lg bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const focusTasks = [...summary.overdueTasks, ...summary.todayTasks];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Tổng quan (Dashboard)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ngày hôm nay: <span className="font-medium text-slate-700 dark:text-slate-200">{localToday}</span> — Mọi số liệu đồng bộ trực tiếp từ dữ liệu dự án, công việc và lịch.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateDailyPlan}
          data-testid="dashboard-open-daily-plan"
          className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-950"
        >
          <ListChecks className="h-4 w-4" />
          Lập Kế hoạch ngày
        </button>
      </div>

      {/* 4 clickable KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          data-testid="kpi-active-projects"
          onClick={() => onNavigateProjects('IN_PROGRESS')}
          className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-blue-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800"
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Dự án đang hoạt động
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {summary.counts.activeProjects}
            </p>
          </div>
          <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600 transition group-hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-400">
            <FolderKanban className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          data-testid="kpi-today-tasks"
          onClick={() => onNavigateTasks('TODAY')}
          className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-sky-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-800"
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Task hôm nay
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {summary.counts.todayTasks}
            </p>
          </div>
          <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600 transition group-hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-400">
            <Clock className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          data-testid="kpi-overdue-tasks"
          onClick={() => onNavigateTasks('OVERDUE')}
          className={`group flex items-center justify-between rounded-xl border bg-white p-4 text-left shadow-2xs transition hover:shadow-sm dark:bg-slate-900 ${
            summary.counts.overdueTasks > 0
              ? 'border-red-200 hover:border-red-300 dark:border-red-900/70 dark:hover:border-red-800'
              : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Task quá hạn
            </p>
            <p
              className={`mt-1 text-2xl font-bold ${
                summary.counts.overdueTasks > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {summary.counts.overdueTasks}
            </p>
          </div>
          <div className="rounded-xl bg-red-50 p-2.5 text-red-600 transition group-hover:bg-red-100 dark:bg-red-950/60 dark:text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          data-testid="kpi-completed-tasks"
          onClick={() => onNavigateTasks('COMPLETED')}
          className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-2xs transition hover:border-emerald-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-800"
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Task hoàn thành
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {summary.counts.completedTasks}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600 transition group-hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </button>
      </div>

      {/* Main 2-column grid matching PDD Section 6 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left 2 cols: Recent Projects + Quick Access */}
        <div className="space-y-5 lg:col-span-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Dự án gần đây & tiến độ
              </h2>
              <button
                type="button"
                onClick={() => onNavigateProjects('ALL')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {summary.recentProjects.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Chưa có dự án nào. Nhấn nút "Tạo dự án" ở góc trên để bắt đầu.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {summary.recentProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-blue-300 hover:bg-slate-50/50 dark:border-slate-800 dark:hover:border-blue-800 dark:hover:bg-slate-800/40"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: project.color ?? '#2563eb' }}
                          />
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {project.name}
                          </span>
                        </div>
                        {project.isPinned && (
                          <Pin className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <ProjectStatusBadge status={project.status} />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {project.resourceCount ?? 0} tài nguyên
                        </span>
                      </div>
                    </div>
                    <ProgressBar progress={project.progress} />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Quick Access — Tài nguyên mở nhanh
              </h2>
              <span className="text-[11px] text-slate-400">
                Ưu tiên tài nguyên đã ghim
              </span>
            </div>

            {summary.quickAccessResources.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Chưa có tài nguyên nào. Hãy thêm thư mục, tệp tin hoặc URL trong dự án của bạn.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {summary.quickAccessResources.map((resource) => {
                  const parent = projectMap.get(resource.projectId);
                  return (
                    <button
                      key={resource.id}
                      type="button"
                      onClick={() => handleQuickOpenResource(resource)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-left transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:hover:border-blue-800 dark:hover:bg-blue-950/30"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ResourceMiniIcon type={resource.type} />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {resource.name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {parent ? parent.name : resource.target}
                          </p>
                        </div>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right col: Today & Overdue Tasks + Upcoming Deadlines & Schedules */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cần xử lý hôm nay & quá hạn
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTasks('TODAY')}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Mở Tasks
              </button>
            </div>

            {focusTasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Tuyệt vời! Không có task quá hạn hay đến hạn hôm nay.
              </p>
            ) : (
              <ul className="space-y-2">
                {focusTasks.slice(0, 8).map((task) => {
                  const overdue = task.dueDate !== null && task.dueDate < localToday;
                  return (
                    <li
                      key={task.id}
                      className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${
                        overdue
                          ? 'border-red-200 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleQuickCompleteTask(task)}
                        aria-label={`Hoàn thành nhanh ${task.title}`}
                        className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600"
                      >
                        <Circle className="h-4 w-4" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="block truncate text-left text-xs font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100"
                        >
                          {task.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <TaskPriorityBadge priority={task.priority} />
                          {overdue ? (
                            <span className="text-[11px] font-medium text-red-600 dark:text-red-400">
                              Quá hạn • {task.dueDate}
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-500">
                              Hôm nay
                            </span>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Sắp tới (14 ngày) & Lịch
              </h2>
              <button
                type="button"
                onClick={onNavigateCalendar}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Mở Lịch</span>
              </button>
            </div>

            {summary.upcomingSchedules.length === 0 &&
            summary.upcomingDeadlines.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Chưa có deadline hay sự kiện lịch nào trong 14 ngày tới.
              </p>
            ) : (
              <div className="space-y-3">
                {summary.upcomingSchedules.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                      Lịch cá nhân
                    </p>
                    {summary.upcomingSchedules.slice(0, 4).map((sch) => (
                      <button
                        key={sch.id}
                        type="button"
                        onClick={onNavigateCalendar}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-teal-200/80 bg-teal-50/50 px-2.5 py-1.5 text-left text-xs hover:bg-teal-50 dark:border-teal-900/60 dark:bg-teal-950/30"
                      >
                        <span className="truncate font-medium text-teal-900 dark:text-teal-200">
                          {sch.title}
                        </span>
                        <span className="shrink-0 text-[11px] text-teal-700 dark:text-teal-400">
                          {toLocalDateKey(sch.startAt)} •{' '}
                          {formatLocalTimeRange(sch.startAt, sch.endAt)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {summary.upcomingDeadlines.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                      Deadline sắp tới
                    </p>
                    {summary.upcomingDeadlines.slice(0, 5).map((item) => (
                      <button
                        key={`${item.kind}-${item.id}`}
                        type="button"
                        onClick={() => {
                          if (item.kind === 'TASK') {
                            setSelectedTaskId(item.id);
                          } else if (item.projectId) {
                            onOpenProject(item.projectId, 'milestones');
                          }
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-left text-xs hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
                          {item.kind === 'MILESTONE' ? (
                            <Flag className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                          ) : (
                            <Clock className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                          )}
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {item.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-slate-500">
                          {item.dueDate}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <TaskDetailModal
        taskId={selectedTaskId}
        projects={projects}
        categories={categories}
        onClose={() => setSelectedTaskId(null)}
        onEditTask={(task) => setEditingTask(task)}
        onChanged={() => {
          void loadSummary();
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
          void loadSummary();
          onDataChanged();
          onNotify('success', 'Đã cập nhật công việc');
        }}
        onOpenCategoryManager={() => undefined}
      />
    </div>
  );
}
