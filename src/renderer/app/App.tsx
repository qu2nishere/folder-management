import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar, type NavSection } from '@renderer/components/layout/Sidebar';
import { Topbar } from '@renderer/components/layout/Topbar';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import { ToastBanner, type ToastMessage } from '@renderer/components/ui/Toast';
import { CalendarView } from '@renderer/features/calendar/CalendarView';
import { DailyPlanningView } from '@renderer/features/daily-planning/DailyPlanningView';
import { DashboardView } from '@renderer/features/dashboard/DashboardView';
import {
  ProjectDetailView,
  type ProjectDetailTab,
} from '@renderer/features/projects/ProjectDetailView';
import { ProjectFormModal } from '@renderer/features/projects/ProjectFormModal';
import { ProjectListView } from '@renderer/features/projects/ProjectListView';
import { QuickAccessPalette } from '@renderer/features/quick-access/QuickAccessPalette';
import { ResourceListPanel } from '@renderer/features/resources/ResourceListPanel';
import { SettingsView } from '@renderer/features/settings/SettingsView';
import { TaskDetailModal } from '@renderer/features/tasks/TaskDetailModal';
import { TaskFormModal } from '@renderer/features/tasks/TaskFormModal';
import { TaskListPanel } from '@renderer/features/tasks/TaskListPanel';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { LanguageProvider, TRANSLATIONS } from '@renderer/lib/i18n';
import type {
  AppLanguage,
  Category,
  Milestone,
  Note,
  Project,
  ProjectStatus,
  Resource,
  TaskDetail,
  TaskView,
  ThemePreference,
} from '@shared/types';

function readInitialTheme(): ThemePreference {
  try {
    const saved = window.localStorage.getItem('project-hub-theme');
    if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
  } catch {
    // Ignore storage error
  }
  return 'light';
}

function readInitialLanguage(): AppLanguage {
  try {
    const saved = window.localStorage.getItem('project-hub-language');
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    // Ignore storage error
  }
  return 'vi';
}

export function App() {
  const [theme, setTheme] = useState<ThemePreference>(readInitialTheme);
  const [language, setLanguage] = useState<AppLanguage>(readInitialLanguage);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projectDetailInitialTab, setProjectDetailInitialTab] =
    useState<ProjectDetailTab>('description');
  const [initialTaskView, setInitialTaskView] = useState<TaskView>('ALL');
  const [dashboardRefreshToken, setDashboardRefreshToken] = useState(0);

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const [resources, setResources] = useState<Resource[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourcesError, setResourcesError] = useState<string | null>(null);

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [milestonesLoading, setMilestonesLoading] = useState(false);
  const [milestonesError, setMilestonesError] = useState<string | null>(null);

  const [notes, setNotes] = useState<Note[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState<string | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'ALL'>('ALL');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'updatedAt' | 'name' | 'dueDate' | 'createdAt'>(
    'updatedAt',
  );

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [confirmDeleteProject, setConfirmDeleteProject] = useState<Project | null>(null);
  const [deletingProject, setDeletingProject] = useState(false);
  const [taskCreateTrigger, setTaskCreateTrigger] = useState(0);
  const [scheduleCreateTrigger, setScheduleCreateTrigger] = useState(0);
  const [quickAccessOpen, setQuickAccessOpen] = useState(false);
  const [quickTaskId, setQuickTaskId] = useState<string | null>(null);
  const [quickEditingTask, setQuickEditingTask] = useState<TaskDetail | null>(null);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastCounter = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const notify = useCallback((kind: ToastMessage['kind'], text: string) => {
    toastCounter.current += 1;
    const id = toastCounter.current;
    setToast({ id, kind, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const bumpDashboard = useCallback(() => {
    setDashboardRefreshToken((n) => n + 1);
  }, []);

  const resolvedDark = theme === 'dark' || (theme === 'system' && systemPrefersDark);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function syncSettingsFromDb() {
      try {
        const persisted = unwrapResult(await dataClient.settings.get());
        if (!cancelled) {
          setTheme(persisted.theme);
          setLanguage(persisted.language);
        }
      } catch {
        // Fallback to localStorage preference
      }
    }
    void syncSettingsFromDb();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolvedDark);
    try {
      window.localStorage.setItem('project-hub-theme', theme);
    } catch {
      // Ignore storage error
    }
  }, [theme, resolvedDark]);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem('project-hub-language', language);
    } catch {
      // Ignore storage error
    }
  }, [language]);

  useEffect(() => {
    const handleShortcuts = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuickAccessOpen((prev) => !prev);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        if (activeSection === 'tasks') {
          setTaskCreateTrigger((n) => n + 1);
        } else if (activeSection === 'calendar') {
          setScheduleCreateTrigger((n) => n + 1);
        } else {
          setEditingProject(null);
          setProjectModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, [activeSection]);

  useEffect(() => {
    try {
      return dataClient.app.onQuickAccessOpen(() => {
        setQuickAccessOpen(true);
      });
    } catch {
      return undefined;
    }
  }, []);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    setProjectsError(null);
    try {
      const list = unwrapResult(
        await dataClient.projects.list({
          search: activeSection === 'projects' && !selectedProjectId ? search : undefined,
          status: activeSection === 'projects' && !selectedProjectId ? statusFilter : 'ALL',
          includeArchived:
            activeSection === 'projects' && !selectedProjectId ? includeArchived : true,
          sortBy,
          sortOrder: sortBy === 'name' || sortBy === 'dueDate' ? 'asc' : 'desc',
        }),
      );
      setProjects(list);
    } catch (err) {
      setProjectsError(
        err instanceof Error ? err.message : 'Không thể tải danh sách dự án',
      );
    } finally {
      setProjectsLoading(false);
    }
  }, [activeSection, selectedProjectId, search, statusFilter, includeArchived, sortBy]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const loadCategories = useCallback(async () => {
    try {
      const list = unwrapResult(await dataClient.categories.list());
      setCategories(list);
    } catch {
      // Ignore silent load error
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const loadResources = useCallback(async () => {
    if (!selectedProjectId && activeSection !== 'resources') return;
    setResourcesLoading(true);
    setResourcesError(null);
    try {
      const list = unwrapResult(
        await dataClient.resources.list({
          projectId: selectedProjectId ?? undefined,
        }),
      );
      setResources(list);
    } catch (err) {
      setResourcesError(
        err instanceof Error ? err.message : 'Không thể tải danh sách tài nguyên',
      );
    } finally {
      setResourcesLoading(false);
    }
  }, [selectedProjectId, activeSection]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const loadMilestones = useCallback(async () => {
    if (!selectedProjectId) {
      setMilestones([]);
      return;
    }
    setMilestonesLoading(true);
    setMilestonesError(null);
    try {
      const list = unwrapResult(
        await dataClient.milestones.list({ projectId: selectedProjectId }),
      );
      setMilestones(list);
    } catch (err) {
      setMilestonesError(
        err instanceof Error ? err.message : 'Không thể tải danh sách milestone',
      );
    } finally {
      setMilestonesLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    void loadMilestones();
  }, [loadMilestones]);

  const loadNotes = useCallback(async () => {
    if (!selectedProjectId) {
      setNotes([]);
      return;
    }
    setNotesLoading(true);
    setNotesError(null);
    try {
      const list = unwrapResult(
        await dataClient.notes.list({ projectId: selectedProjectId }),
      );
      setNotes(list);
    } catch (err) {
      setNotesError(
        err instanceof Error ? err.message : 'Không thể tải danh sách ghi chú',
      );
    } finally {
      setNotesLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const visibleProjects = useMemo(
    () =>
      projects.filter((p) => {
        if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
        if (!includeArchived && statusFilter === 'ALL' && p.status === 'ARCHIVED') {
          return false;
        }
        return true;
      }),
    [projects, statusFilter, includeArchived],
  );

  const nonArchivedProjects = useMemo(
    () => projects.filter((p) => p.status !== 'ARCHIVED'),
    [projects],
  );

  const pinnedProjects = useMemo(
    () => nonArchivedProjects.filter((p) => p.isPinned),
    [nonArchivedProjects],
  );

  function openProjectDetail(
    projectId: string,
    tab: ProjectDetailTab = 'description',
  ) {
    setActiveSection('projects');
    setProjectDetailInitialTab(tab);
    setSelectedProjectId(projectId);
  }

  async function handleTogglePin(project: Project) {
    try {
      unwrapResult(
        await dataClient.projects.update({
          id: project.id,
          isPinned: !project.isPinned,
        }),
      );
      await loadProjects();
      bumpDashboard();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Không thể cập nhật ghim');
    }
  }

  async function handleArchiveProject(project: Project) {
    try {
      unwrapResult(await dataClient.projects.archive(project.id));
      notify('info', `Đã lưu trữ dự án "${project.name}"`);
      if (selectedProjectId === project.id && !includeArchived) {
        setSelectedProjectId(null);
      }
      await loadProjects();
      bumpDashboard();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Không thể lưu trữ dự án');
    }
  }

  async function handleConfirmDeleteProject() {
    if (!confirmDeleteProject) return;
    setDeletingProject(true);
    try {
      unwrapResult(await dataClient.projects.delete(confirmDeleteProject.id));
      notify(
        'success',
        `Đã xóa dự án "${confirmDeleteProject.name}" (thư mục & tệp gốc trên máy vẫn nguyên vẹn)`,
      );
      if (selectedProjectId === confirmDeleteProject.id) {
        setSelectedProjectId(null);
      }
      setConfirmDeleteProject(null);
      await loadProjects();
      bumpDashboard();
      if (activeSection === 'resources') {
        await loadResources();
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Không thể xóa dự án');
    } finally {
      setDeletingProject(false);
    }
  }

  async function handleOpenRootFolder(project: Project) {
    const res = await dataClient.projects.openRootFolder(project.id);
    if (!res.ok) {
      notify('error', res.error.message);
      return;
    }
    notify('success', `Đã mở thư mục gốc của "${project.name}"`);
  }

  const dict = TRANSLATIONS[language];

  const searchPlaceholder =
    activeSection === 'resources'
      ? dict.searchPlaceholderResources
      : activeSection === 'tasks'
        ? dict.searchPlaceholderTasks
        : selectedProject
          ? dict.searchPlaceholderProject
          : dict.searchPlaceholderDefault;

  const primaryActionLabel =
    activeSection === 'tasks'
      ? dict.actionNewTask
      : activeSection === 'calendar'
        ? dict.actionNewEvent
        : dict.actionNewProject;

  return (
    <LanguageProvider language={language} onLanguageChange={setLanguage}>
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        selectedProjectId={selectedProjectId}
        pinnedProjects={pinnedProjects}
        theme={theme}
        resolvedDark={resolvedDark}
        onSelectSection={(section) => {
          setActiveSection(section);
          setSelectedProjectId(null);
          setSearch('');
          if (section === 'tasks') setInitialTaskView('ALL');
        }}
        onSelectProject={(projectId) => openProjectDetail(projectId, 'description')}
        onToggleTheme={() => {
          const next: ThemePreference = resolvedDark ? 'light' : 'dark';
          setTheme(next);
          void dataClient.settings.update({ theme: next });
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          search={search}
          searchPlaceholder={searchPlaceholder}
          searchInputRef={searchInputRef}
          primaryActionLabel={primaryActionLabel}
          onSearchChange={setSearch}
          onOpenQuickAccess={() => setQuickAccessOpen(true)}
          onPrimaryAction={() => {
            if (activeSection === 'tasks') {
              setTaskCreateTrigger((n) => n + 1);
            } else if (activeSection === 'calendar') {
              setScheduleCreateTrigger((n) => n + 1);
            } else {
              setEditingProject(null);
              setProjectModalOpen(true);
            }
          }}
        />

        <main className="flex-1 overflow-y-auto p-6">
          {selectedProject ? (
            <ProjectDetailView
              project={selectedProject}
              projects={nonArchivedProjects}
              initialTab={projectDetailInitialTab}
              resources={resources}
              resourcesLoading={resourcesLoading}
              resourcesError={resourcesError}
              milestones={milestones}
              milestonesLoading={milestonesLoading}
              milestonesError={milestonesError}
              notes={notes}
              notesLoading={notesLoading}
              notesError={notesError}
              categories={categories}
              searchQuery={search}
              onBack={() => setSelectedProjectId(null)}
              onEditProject={() => {
                setEditingProject(selectedProject);
                setProjectModalOpen(true);
              }}
              onTogglePin={() => handleTogglePin(selectedProject)}
              onArchiveProject={() => handleArchiveProject(selectedProject)}
              onDeleteProject={() => setConfirmDeleteProject(selectedProject)}
              onOpenRootFolder={() => handleOpenRootFolder(selectedProject)}
              onRefreshResources={() => {
                void loadResources();
                void loadProjects();
                bumpDashboard();
              }}
              onRefreshMilestonesAndProject={() => {
                void loadMilestones();
                void loadProjects();
                bumpDashboard();
              }}
              onRefreshNotes={() => void loadNotes()}
              onRefreshCategories={() => void loadCategories()}
              onNotify={notify}
            />
          ) : activeSection === 'dashboard' ? (
            <DashboardView
              projects={nonArchivedProjects}
              categories={categories}
              refreshToken={dashboardRefreshToken}
              onNavigateProjects={(status) => {
                setStatusFilter(status);
                setIncludeArchived(status === 'ARCHIVED');
                setActiveSection('projects');
                setSelectedProjectId(null);
              }}
              onNavigateTasks={(view) => {
                setInitialTaskView(view);
                setActiveSection('tasks');
                setSelectedProjectId(null);
              }}
              onNavigateCalendar={() => {
                setActiveSection('calendar');
                setSelectedProjectId(null);
              }}
              onNavigateDailyPlan={() => {
                setActiveSection('daily-plan');
                setSelectedProjectId(null);
              }}
              onOpenProject={(projectId, tab) => openProjectDetail(projectId, tab)}
              onDataChanged={() => {
                void loadProjects();
                void loadCategories();
                bumpDashboard();
              }}
              onNotify={notify}
            />
          ) : activeSection === 'daily-plan' ? (
            <DailyPlanningView
              projects={nonArchivedProjects}
              categories={categories}
              onDataChanged={() => {
                void loadProjects();
                void loadCategories();
                bumpDashboard();
              }}
              onNotify={notify}
            />
          ) : activeSection === 'settings' ? (
            <SettingsView
              theme={theme}
              language={language}
              onThemeChange={setTheme}
              onLanguageChange={setLanguage}
              onRestored={() => {
                setSelectedProjectId(null);
                void loadProjects();
                void loadCategories();
                bumpDashboard();
              }}
              onNotify={notify}
            />
          ) : activeSection === 'calendar' ? (
            <CalendarView
              projects={nonArchivedProjects}
              categories={categories}
              externalCreateTrigger={scheduleCreateTrigger}
              onOpenProjectMilestone={(projectId) =>
                openProjectDetail(projectId, 'milestones')
              }
              onDataChanged={() => {
                void loadProjects();
                void loadCategories();
                bumpDashboard();
              }}
              onNotify={notify}
            />
          ) : activeSection === 'tasks' ? (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-cozy-forest dark:text-cozy-cream">
                  {dict.tasksHeading}
                </h1>
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                  {language === 'en'
                    ? 'Manage project tasks and standalone personal tasks, track due dates, and open linked resources.'
                    : 'Quản lý công việc theo dự án và việc cá nhân độc lập, theo dõi hạn hoàn thành và mở nhanh tài nguyên gắn kèm.'}
                </p>
              </div>
              <TaskListPanel
                initialView={initialTaskView}
                projects={nonArchivedProjects}
                categories={categories}
                searchQuery={search}
                externalCreateTrigger={taskCreateTrigger}
                onTasksChanged={() => {
                  void loadProjects();
                  void loadCategories();
                  bumpDashboard();
                }}
                onCategoriesChanged={() => void loadCategories()}
                onNotify={notify}
              />
            </div>
          ) : activeSection === 'resources' ? (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-cozy-forest dark:text-cozy-cream">
                  {language === 'en' ? 'All Resources' : 'Tất cả tài nguyên'}
                </h1>
                <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                  {language === 'en'
                    ? 'Quickly open folders, files, workspaces, and links across every project.'
                    : 'Truy cập nhanh thư mục, tệp tin, không gian làm việc và liên kết trên mọi dự án.'}
                </p>
              </div>
              <ResourceListPanel
                projects={nonArchivedProjects}
                resources={resources}
                loading={resourcesLoading}
                error={resourcesError}
                searchQuery={search}
                onRefresh={() => {
                  void loadResources();
                  void loadProjects();
                  bumpDashboard();
                }}
                onNotify={notify}
              />
            </div>
          ) : (
            <ProjectListView
              projects={visibleProjects}
              loading={projectsLoading}
              error={projectsError}
              viewMode={viewMode}
              statusFilter={statusFilter}
              includeArchived={includeArchived}
              sortBy={sortBy}
              onViewModeChange={setViewMode}
              onStatusFilterChange={setStatusFilter}
              onIncludeArchivedChange={setIncludeArchived}
              onSortByChange={setSortBy}
              onCreateProject={() => {
                setEditingProject(null);
                setProjectModalOpen(true);
              }}
              onOpenProject={(project) => openProjectDetail(project.id, 'description')}
              onEditProject={(project) => {
                setEditingProject(project);
                setProjectModalOpen(true);
              }}
              onTogglePin={handleTogglePin}
              onArchiveProject={handleArchiveProject}
              onDeleteProject={(project) => setConfirmDeleteProject(project)}
              onOpenRootFolder={handleOpenRootFolder}
              onRetry={() => void loadProjects()}
            />
          )}
        </main>
      </div>

      <ProjectFormModal
        open={projectModalOpen}
        editingProject={editingProject}
        onClose={() => setProjectModalOpen(false)}
        onSaved={(saved) => {
          void loadProjects();
          bumpDashboard();
          notify(
            'success',
            editingProject
              ? `Đã cập nhật dự án "${saved.name}"`
              : `Đã tạo dự án "${saved.name}"`,
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteProject)}
        title="Xóa dự án này?"
        message={`Xóa "${confirmDeleteProject?.name ?? ''}" sẽ xóa toàn bộ công việc, milestone, ghi chú, lịch gắn kèm và danh sách liên kết tài nguyên của dự án trong ứng dụng.`}
        safetyNote="An toàn dữ liệu: Xóa dự án trong Project Hub tuyệt đối không xóa bất kỳ thư mục hay tệp gốc nào trên ổ đĩa của bạn."
        confirmLabel="Xóa dự án"
        destructive
        busy={deletingProject}
        onConfirm={handleConfirmDeleteProject}
        onCancel={() => setConfirmDeleteProject(null)}
      />

      <QuickAccessPalette
        open={quickAccessOpen}
        onClose={() => setQuickAccessOpen(false)}
        onOpenProject={(projectId) => openProjectDetail(projectId, 'description')}
        onOpenTask={(taskId) => setQuickTaskId(taskId)}
        onNotify={notify}
      />

      <TaskDetailModal
        taskId={quickTaskId}
        projects={nonArchivedProjects}
        categories={categories}
        onClose={() => setQuickTaskId(null)}
        onEditTask={(task) => setQuickEditingTask(task)}
        onChanged={() => {
          void loadProjects();
          bumpDashboard();
        }}
        onNotify={notify}
      />

      <TaskFormModal
        open={Boolean(quickEditingTask)}
        projects={nonArchivedProjects}
        categories={categories}
        editingTask={quickEditingTask}
        onClose={() => setQuickEditingTask(null)}
        onSaved={() => {
          void loadProjects();
          bumpDashboard();
          notify('success', 'Đã cập nhật công việc');
        }}
        onOpenCategoryManager={() => undefined}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
    </LanguageProvider>
  );
}
