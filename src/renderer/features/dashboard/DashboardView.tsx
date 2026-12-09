import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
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
  ScrollText,
  Sparkles,
  Trees,
} from 'lucide-react';
import {
  ProgressBar,
  ProjectStatusBadge,
  TaskPriorityBadge,
} from '@renderer/components/ui/StatusBadge';
import { TaskDetailModal } from '@renderer/features/tasks/TaskDetailModal';
import { TaskFormModal } from '@renderer/features/tasks/TaskFormModal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { getRankLabel, useI18n } from '@renderer/lib/i18n';
import {
  DEFAULT_RPG_SKILLS,
  calculateRpgProfile,
  formatLocalTimeRange,
  getLocalTodayIso,
  getTaskXpReward,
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
  onOpenProject: (
    projectId: string,
    initialTab?: 'description' | 'resources' | 'tasks' | 'milestones' | 'notes',
  ) => void;
  onDataChanged: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

function ResourceMiniIcon({ type }: { type: ResourceType }) {
  switch (type) {
    case 'FOLDER':
      return <Folder className="h-4 w-4 text-cozy-gold" />;
    case 'FILE':
      return <FileText className="h-4 w-4 text-cozy-sage" />;
    case 'WORKSPACE':
      return <Layers className="h-4 w-4 text-amber-600 dark:text-cozy-gold" />;
    case 'GIT_LOCAL':
      return <FolderGit2 className="h-4 w-4 text-orange-600 dark:text-orange-400" />;
    case 'URL':
      return <Globe className="h-4 w-4 text-emerald-600 dark:text-cozy-sage" />;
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
  const { t, language } = useI18n();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seedingSkills, setSeedingSkills] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<TaskDetail | null>(null);

  const localToday = getLocalTodayIso();

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashboardData, tasksList] = await Promise.all([
        dataClient.dashboard.getSummary({ localToday, upcomingDays: 14 }),
        dataClient.tasks.list({}),
      ]);
      setSummary(unwrapResult(dashboardData));
      setAllTasks(unwrapResult(tasksList));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể tải dữ liệu Dashboard',
      );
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

  const rpg = useMemo(
    () => calculateRpgProfile(allTasks, categories, localToday),
    [allTasks, categories, localToday],
  );

  async function handleQuickCompleteTask(task: Task) {
    try {
      unwrapResult(
        await dataClient.tasks.update({
          id: task.id,
          status: 'DONE',
        }),
      );
      const reward = getTaskXpReward(task.priority);
      onNotify('success', `Đã hoàn thành "${task.title}" (+${reward} XP)`);
      await loadSummary();
      onDataChanged();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : 'Không thể cập nhật trạng thái công việc',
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

  async function handleSeedStarterSkills() {
    setSeedingSkills(true);
    try {
      let created = 0;
      for (const seed of DEFAULT_RPG_SKILLS) {
        const res = await dataClient.categories.create({
          name: seed.name,
          color: seed.color,
        });
        if (res.ok) created += 1;
      }
      onNotify(
        'success',
        `Đã mở khóa ${created} nhánh kỹ năng trong Skill Tree!`,
      );
      onDataChanged();
      await loadSummary();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể khởi tạo Skill Tree',
      );
    } finally {
      setSeedingSkills(false);
    }
  }

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="h-36 animate-pulse rounded-2xl border border-cozy-sand bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-2xl border border-cozy-sand bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-2xl border border-cozy-sand bg-white lg:col-span-2 dark:border-slate-800 dark:bg-slate-900" />
          <div className="h-64 animate-pulse rounded-2xl border border-cozy-sand bg-white dark:border-slate-800 dark:bg-slate-900" />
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
      {/* Cozy Workspace + RPG Hero Banner */}
      <section
        data-testid="rpg-hero-banner"
        className="relative overflow-hidden rounded-2xl border border-cozy-sand/90 bg-gradient-to-br from-[#FCF9F2] via-[#F7F2E7] to-[#EFE7D7] p-5 shadow-xs dark:border-slate-800 dark:from-[#26312B] dark:via-[#222B26] dark:to-[#1C2420]"
      >
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-cozy-forest dark:text-cozy-cream">
                  {t('dashboardHeading')}
                </h1>
                <span className="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
                  {t('todayLabel')}:{' '}
                  <strong className="font-semibold text-cozy-forest dark:text-cozy-cream">
                    {localToday}
                  </strong>
                </span>
              </div>

              <p className="inline-flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <Compass className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-cozy-gold" />
                <span className="font-semibold text-amber-800 dark:text-cozy-gold">
                  {t('rpgTitle')}
                </span>
                <span className="text-slate-400">•</span>
                <span>{t('rpgSubtitle')}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onNavigateDailyPlan}
                data-testid="dashboard-open-daily-plan"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-cozy-sage/45 bg-cozy-sage/18 px-3.5 text-xs font-semibold text-cozy-forest transition-colors hover:bg-cozy-sage/28 dark:border-cozy-sage/40 dark:bg-cozy-sage/20 dark:text-cozy-cream dark:hover:bg-cozy-sage/30"
              >
                <ListChecks className="h-4 w-4 text-blue-600 dark:text-cozy-sage" />
                <span>{t('openDailyPlanBtn')}</span>
              </button>

              <span
                data-testid="rpg-daily-xp"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-cozy-gold/45 bg-white/85 px-3 text-xs font-semibold text-amber-800 tabular-nums dark:border-cozy-gold/30 dark:bg-slate-900/70 dark:text-cozy-gold"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-700 dark:text-cozy-gold" />
                <span>
                  {t('dailyXpLabel')}: {rpg.dailyXpEarned}
                </span>
              </span>
            </div>
          </div>

          {/* RPG Adventurer Level & XP Card */}
          <div
            data-testid="rpg-level-card"
            className="w-full max-w-md rounded-2xl border border-cozy-gold/35 bg-cozy-forest p-4 text-cozy-cream shadow-sm dark:border-cozy-gold/30 dark:bg-[#18201C]"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cozy-gold/45 bg-cozy-gold/18 text-cozy-gold">
                  <Award className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10.5px] font-semibold tracking-wider text-cozy-sand/85 uppercase">
                    {t('adventurerStatus')}
                  </p>
                  <p className="truncate text-sm font-bold text-cozy-cream">
                    {t('levelWord')} {rpg.level} —{' '}
                    {getRankLabel(rpg.rankTitle, language)}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right tabular-nums">
                <p className="font-mono text-xs font-bold text-cozy-gold">
                  {rpg.xpInCurrentLevel} / {rpg.xpForNextLevel} XP
                </p>
                <p className="text-[11px] text-cozy-sand/80">
                  {t('totalXpLabel')} {rpg.totalXp} XP
                </p>
              </div>
            </div>

            <div className="mt-3.5 space-y-1.5">
              <div
                role="progressbar"
                aria-label="Tiến độ kinh nghiệm cấp độ"
                aria-valuenow={rpg.levelProgressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full overflow-hidden rounded-none bg-white/12"
              >
                <div
                  className="h-full rounded-none bg-gradient-to-r from-cozy-sage to-cozy-gold transition-all duration-300"
                  style={{ width: `${Math.max(rpg.levelProgressPercent, rpg.totalXp > 0 ? 4 : 0)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-cozy-sand/80 tabular-nums">
                <span>
                  {rpg.completedQuestsCount} {t('questsDoneLabel')}
                </span>
                <span>
                  {t('xpToNextPrefix') ? `${t('xpToNextPrefix')} ` : ''}
                  {rpg.xpForNextLevel - rpg.xpInCurrentLevel} {t('xpToNextSuffix')}{' '}
                  {rpg.level + 1}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4 clickable KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          data-testid="kpi-active-projects"
          onClick={() => onNavigateProjects('IN_PROGRESS')}
          className="group flex items-center justify-between rounded-2xl border border-cozy-sand/90 bg-white px-4 py-4 text-left shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-cozy-sage hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-cozy-sage/70"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('kpiActiveProjects')}
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-cozy-forest tabular-nums dark:text-cozy-cream">
              {summary.counts.activeProjects}
            </p>
          </div>
          <div className="rounded-xl border border-cozy-sage/25 bg-cozy-sage/14 p-2.5 text-blue-600 transition-colors group-hover:bg-cozy-sage/24 dark:border-cozy-sage/25 dark:bg-cozy-sage/18 dark:text-cozy-sage">
            <FolderKanban className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          data-testid="kpi-today-tasks"
          onClick={() => onNavigateTasks('TODAY')}
          className="group flex items-center justify-between rounded-2xl border border-cozy-sand/90 bg-white px-4 py-4 text-left shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-cozy-gold hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-cozy-gold/70"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('kpiTodayTasks')}
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-cozy-forest tabular-nums dark:text-cozy-cream">
              {summary.counts.todayTasks}
            </p>
          </div>
          <div className="rounded-xl border border-cozy-gold/25 bg-cozy-gold/15 p-2.5 text-amber-700 transition-colors group-hover:bg-cozy-gold/25 dark:border-cozy-gold/25 dark:bg-cozy-gold/18 dark:text-cozy-gold">
            <Clock className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          data-testid="kpi-overdue-tasks"
          onClick={() => onNavigateTasks('OVERDUE')}
          className={`group flex items-center justify-between rounded-2xl border px-4 py-4 text-left shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
            summary.counts.overdueTasks > 0
              ? 'border-red-200/90 bg-red-50/35 hover:border-red-300 dark:border-red-900/60 dark:bg-red-950/20 dark:hover:border-red-800'
              : 'border-cozy-sand/90 bg-white hover:border-cozy-gold dark:border-slate-800 dark:bg-slate-900'
          }`}
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('kpiOverdueTasks')}
            </p>
            <p
              className={`mt-1.5 text-2xl font-bold tracking-tight tabular-nums ${
                summary.counts.overdueTasks > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-cozy-forest dark:text-cozy-cream'
              }`}
            >
              {summary.counts.overdueTasks}
            </p>
          </div>
          <div className="rounded-xl border border-red-200/60 bg-red-50 p-2.5 text-red-600 transition-colors group-hover:bg-red-100/80 dark:border-red-900/50 dark:bg-red-950/60 dark:text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </button>

        <button
          type="button"
          data-testid="kpi-completed-tasks"
          onClick={() => onNavigateTasks('COMPLETED')}
          className="group flex items-center justify-between rounded-2xl border border-cozy-sand/90 bg-white px-4 py-4 text-left shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-cozy-sage hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-cozy-sage/70"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('kpiCompletedTasks')}
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-cozy-forest tabular-nums dark:text-cozy-cream">
              {summary.counts.completedTasks}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50 p-2.5 text-emerald-700 transition-colors group-hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/60 dark:text-cozy-sage">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </button>
      </div>

      {/* Main 2-column Cozy RPG Workspace Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left 2 cols: Daily Quests + Recent Projects + Quick Access */}
        <div className="space-y-5 lg:col-span-2">
          {/* Daily Quests (Focus Today & Overdue Tasks with XP rewards) */}
          <section
            data-testid="rpg-daily-quests"
            className="rounded-2xl border border-cozy-sand bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScrollText className="h-4 w-4 text-cozy-gold" />
                <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
                  {t('dailyQuestsTitle')}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-sm border border-cozy-gold/40 bg-cozy-gold/12 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-cozy-gold">
                  +{rpg.dailyXpEarned} XP
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTasks('TODAY')}
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-cozy-sage"
                >
                  {t('openTasksLink')}
                </button>
              </div>
            </div>

            {focusTasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-cozy-sand bg-cozy-cream/55 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                {t('noFocusTasks')}
              </p>
            ) : (
              <ul className="space-y-2">
                {focusTasks.slice(0, 8).map((task) => {
                  const overdue =
                    task.dueDate !== null && task.dueDate < localToday;
                  const xpReward = getTaskXpReward(task.priority);
                  return (
                    <li
                      key={task.id}
                      className={`flex items-start justify-between gap-3 rounded-xl border p-3 transition ${
                        overdue
                          ? 'border-red-200 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/20'
                          : 'border-cozy-sand/90 bg-cozy-cream/45 hover:border-cozy-sage/70 dark:border-slate-800 dark:bg-slate-950/45'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleQuickCompleteTask(task)}
                          aria-label={`Hoàn thành nhanh ${task.title}`}
                          className="mt-0.5 shrink-0 text-slate-400 transition hover:text-emerald-600 dark:hover:text-cozy-sage"
                        >
                          <Circle className="h-4 w-4" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(task.id)}
                            className="block truncate text-left text-xs font-semibold text-cozy-forest hover:text-blue-600 dark:text-cozy-cream dark:hover:text-cozy-sage"
                          >
                            {task.title}
                          </button>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <TaskPriorityBadge priority={task.priority} />
                            {overdue ? (
                              <span className="text-[11px] font-semibold text-red-600 tabular-nums dark:text-red-400">
                                Quá hạn • {task.dueDate}
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Hôm nay
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span className="shrink-0 rounded-sm border border-cozy-gold/45 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800 tabular-nums dark:border-cozy-gold/35 dark:bg-cozy-gold/15 dark:text-cozy-gold">
                        +{xpReward} XP
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-cozy-sand bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
                {t('recentProjectsTitle')}
              </h2>
              <button
                type="button"
                onClick={() => onNavigateProjects('ALL')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-cozy-sage"
              >
                <span>{t('viewAll')}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {summary.recentProjects.length === 0 ? (
              <p className="rounded-xl border border-dashed border-cozy-sand px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                {t('noProjectsYet')}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {summary.recentProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-cozy-sand/90 bg-cozy-cream/35 p-4 text-left transition hover:border-cozy-sage hover:bg-cozy-cream/70 dark:border-slate-800 dark:bg-slate-950/35 dark:hover:border-cozy-sage/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: project.color ?? '#86A789' }}
                          />
                          <span className="truncate text-sm font-semibold text-cozy-forest dark:text-cozy-cream">
                            {project.name}
                          </span>
                        </div>
                        {project.isPinned && (
                          <Pin className="h-3.5 w-3.5 shrink-0 text-cozy-gold" />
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

          <section className="rounded-2xl border border-cozy-sand bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
                {t('quickAccessResourcesTitle')}
              </h2>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {t('quickAccessResourcesHint')}
              </span>
            </div>

            {summary.quickAccessResources.length === 0 ? (
              <p className="rounded-xl border border-dashed border-cozy-sand px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                {t('noResourcesYet')}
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
                      className="flex items-center justify-between gap-2 rounded-xl border border-cozy-sand/90 bg-cozy-cream/35 px-3 py-2.5 text-left transition hover:border-cozy-sage hover:bg-cozy-sage/10 dark:border-slate-800 dark:bg-slate-950/35 dark:hover:border-cozy-sage/70"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <ResourceMiniIcon type={resource.type} />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-cozy-forest dark:text-cozy-cream">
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

        {/* Right col: Skill Tree + Upcoming Deadlines & Schedules */}
        <div className="space-y-5">
          {/* RPG Skill Tree */}
          <section
            data-testid="rpg-skill-tree"
            className="rounded-2xl border border-cozy-sand bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trees className="h-4 w-4 text-cozy-sage" />
                <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
                  {t('skillTreeTitle')}
                </h2>
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t('skillTreeHint')}
              </span>
            </div>

            {rpg.skills.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-dashed border-cozy-sand bg-cozy-cream/55 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {t('skillTreeEmptyDesc')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {DEFAULT_RPG_SKILLS.map((seed) => (
                    <span
                      key={seed.name}
                      className="inline-flex items-center gap-1.5 rounded-sm border border-cozy-sand bg-white px-2 py-0.5 text-[11px] font-medium text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-cozy-cream"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: seed.color }}
                      />
                      {seed.name}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={seedingSkills}
                  onClick={() => void handleSeedStarterSkills()}
                  data-testid="seed-rpg-skills-btn"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-cozy-gold/50 bg-cozy-gold/15 px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-cozy-gold/25 disabled:opacity-50 dark:border-cozy-gold/35 dark:text-cozy-gold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {seedingSkills ? t('seedingSkillsBtn') : t('seedSkillsBtn')}
                  </span>
                </button>
              </div>
            ) : (
              <ul className="space-y-3">
                {rpg.skills.map((skill) => (
                  <li key={skill.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-2 font-semibold text-cozy-forest dark:text-cozy-cream">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: skill.color }}
                        />
                        <span className="truncate">{skill.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        Lv.{skill.level} • {skill.xp} XP
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-none bg-cozy-sand/70 dark:bg-slate-800">
                      <div
                        className="h-full rounded-none transition-all duration-300"
                        style={{
                          width: `${Math.max(skill.progressPercent, skill.xp > 0 ? 8 : 0)}%`,
                          backgroundColor: skill.color,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-cozy-sand bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
                {t('upcomingTitle')}
              </h2>
              <button
                type="button"
                onClick={onNavigateCalendar}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-cozy-sage"
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>{t('openCalendarLink')}</span>
              </button>
            </div>

            {summary.upcomingSchedules.length === 0 &&
            summary.upcomingDeadlines.length === 0 ? (
              <p className="rounded-xl border border-dashed border-cozy-sand px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                {t('noUpcomingItems')}
              </p>
            ) : (
              <div className="space-y-3">
                {summary.upcomingSchedules.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                      {t('personalSchedulesLabel')}
                    </p>
                    {summary.upcomingSchedules.slice(0, 4).map((sch) => (
                      <button
                        key={sch.id}
                        type="button"
                        onClick={onNavigateCalendar}
                        className="flex w-full flex-col gap-0.5 rounded-xl border border-cozy-sage/40 bg-cozy-sage/10 px-3 py-2 text-left text-xs transition-colors hover:bg-cozy-sage/20 dark:border-cozy-sage/30 dark:bg-cozy-sage/12 dark:hover:bg-cozy-sage/20"
                      >
                        <span className="truncate font-semibold text-cozy-forest dark:text-cozy-cream">
                          {sch.title}
                        </span>
                        <span className="font-mono text-[11px] text-slate-600 tabular-nums dark:text-cozy-sage">
                          {toLocalDateKey(sch.startAt)} •{' '}
                          {formatLocalTimeRange(sch.startAt, sch.endAt)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {summary.upcomingDeadlines.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                      {t('upcomingDeadlinesLabel')}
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
                        className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-cozy-sand/90 bg-cozy-cream/35 px-3 py-2 text-left text-xs transition-colors hover:border-cozy-sage/60 hover:bg-cozy-cream/80 dark:border-slate-800 dark:bg-slate-950/35 dark:hover:border-cozy-sage/50 dark:hover:bg-slate-800/50"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {item.kind === 'MILESTONE' ? (
                            <Flag className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-cozy-gold" />
                          ) : (
                            <Clock className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-cozy-sage" />
                          )}
                          <span className="truncate font-medium text-cozy-forest dark:text-cozy-cream">
                            {item.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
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
          setEditingTask(null);
          void loadSummary();
          onDataChanged();
          onNotify('success', 'Đã cập nhật công việc');
        }}
        onOpenCategoryManager={() => undefined}
      />
    </div>
  );
}
