import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar, type NavSection } from '@renderer/components/layout/Sidebar';
import { Topbar } from '@renderer/components/layout/Topbar';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import { ToastBanner, type ToastMessage } from '@renderer/components/ui/Toast';
import { ProjectDetailView } from '@renderer/features/projects/ProjectDetailView';
import { ProjectFormModal } from '@renderer/features/projects/ProjectFormModal';
import { ProjectListView } from '@renderer/features/projects/ProjectListView';
import { ResourceListPanel } from '@renderer/features/resources/ResourceListPanel';
import { TaskListPanel } from '@renderer/features/tasks/TaskListPanel';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import type {
  Category,
  Milestone,
  Project,
  ProjectStatus,
  Resource,
} from '@shared/types';

function readInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem('project-hub-theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage error
  }
  return 'light';
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(readInitialTheme);
  const [activeSection, setActiveSection] = useState<NavSection>('projects');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState<string | null>(null);

  const [resources, setResources] = useState<Resource[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourcesError, setResourcesError] = useState<string | null>(null);

  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [milestonesLoading, setMilestonesLoading] = useState(false);
  const [milestonesError, setMilestonesError] = useState<string | null>(null);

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

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('project-hub-theme', theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  useEffect(() => {
    const handleShortcuts = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'n') {
        event.preventDefault();
        if (activeSection === 'tasks') {
          setTaskCreateTrigger((n) => n + 1);
        } else {
          setEditingProject(null);
          setProjectModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleShortcuts);
    return () => window.removeEventListener('keydown', handleShortcuts);
  }, [activeSection]);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    setProjectsError(null);
    try {
      const list = unwrapResult(
        await dataClient.projects.list({
          search: activeSection === 'projects' && !selectedProjectId ? search : undefined,
          status: statusFilter,
          includeArchived,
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
      // Ignore silent load error; modal surfaces actionable errors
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

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId],
  );

  const pinnedProjects = useMemo(
    () => projects.filter((p) => p.isPinned && p.status !== 'ARCHIVED'),
    [projects],
  );

  async function handleTogglePin(project: Project) {
    try {
      unwrapResult(
        await dataClient.projects.update({
          id: project.id,
          isPinned: !project.isPinned,
        }),
      );
      await loadProjects();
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

  const searchPlaceholder =
    activeSection === 'resources'
      ? 'Tìm tài nguyên theo tên, đường dẫn, URL... (Ctrl+K)'
      : activeSection === 'tasks'
        ? 'Tìm công việc theo tiêu đề hoặc mô tả... (Ctrl+K)'
        : selectedProject
          ? 'Tìm trong dự án hiện tại... (Ctrl+K)'
          : 'Tìm dự án theo tên hoặc mô tả... (Ctrl+K)';

  const primaryActionLabel =
    activeSection === 'tasks' ? 'Tạo công việc' : 'Tạo dự án';

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        selectedProjectId={selectedProjectId}
        pinnedProjects={pinnedProjects}
        theme={theme}
        onSelectSection={(section) => {
          setActiveSection(section);
          setSelectedProjectId(null);
          setSearch('');
        }}
        onSelectProject={(projectId) => {
          setActiveSection('projects');
          setSelectedProjectId(projectId);
        }}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          search={search}
          searchPlaceholder={searchPlaceholder}
          searchInputRef={searchInputRef}
          primaryActionLabel={primaryActionLabel}
          onSearchChange={setSearch}
          onPrimaryAction={() => {
            if (activeSection === 'tasks') {
              setTaskCreateTrigger((n) => n + 1);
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
              projects={projects}
              resources={resources}
              resourcesLoading={resourcesLoading}
              resourcesError={resourcesError}
              milestones={milestones}
              milestonesLoading={milestonesLoading}
              milestonesError={milestonesError}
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
              }}
              onRefreshMilestonesAndProject={() => {
                void loadMilestones();
                void loadProjects();
              }}
              onRefreshCategories={() => void loadCategories()}
              onNotify={notify}
            />
          ) : activeSection === 'tasks' ? (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Công việc (Tasks)
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Quản lý công việc theo dự án và việc cá nhân độc lập, theo dõi deadline và mở nhanh tài nguyên gắn kèm.
                </p>
              </div>
              <TaskListPanel
                projects={projects}
                categories={categories}
                searchQuery={search}
                externalCreateTrigger={taskCreateTrigger}
                onTasksChanged={() => {
                  void loadProjects();
                  void loadCategories();
                }}
                onCategoriesChanged={() => void loadCategories()}
                onNotify={notify}
              />
            </div>
          ) : activeSection === 'resources' ? (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Tất cả tài nguyên
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Truy cập nhanh thư mục, tệp tin, workspace và URL trên mọi dự án.
                </p>
              </div>
              <ResourceListPanel
                projects={projects}
                resources={resources}
                loading={resourcesLoading}
                error={resourcesError}
                searchQuery={search}
                onRefresh={() => {
                  void loadResources();
                  void loadProjects();
                }}
                onNotify={notify}
              />
            </div>
          ) : (
            <ProjectListView
              projects={projects}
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
              onOpenProject={(project) => setSelectedProjectId(project.id)}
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
        message={`Xóa "${confirmDeleteProject?.name ?? ''}" sẽ xóa toàn bộ công việc, milestone và danh sách liên kết tài nguyên của dự án trong ứng dụng.`}
        safetyNote="An toàn dữ liệu: Xóa dự án trong Project Hub tuyệt đối không xóa bất kỳ thư mục hay tệp gốc nào trên ổ đĩa của bạn."
        confirmLabel="Xóa dự án"
        destructive
        busy={deletingProject}
        onConfirm={handleConfirmDeleteProject}
        onCancel={() => setConfirmDeleteProject(null)}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
