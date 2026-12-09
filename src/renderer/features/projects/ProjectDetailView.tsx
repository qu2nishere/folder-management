import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Calendar,
  FolderOpen,
  Layers,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-react';
import { GitStatusBadge } from '@renderer/components/ui/GitStatusBadge';
import {
  ProgressBar,
  ProjectStatusBadge,
} from '@renderer/components/ui/StatusBadge';
import { MilestoneListPanel } from '@renderer/features/milestones/MilestoneListPanel';
import { NoteListPanel } from '@renderer/features/notes/NoteListPanel';
import { ResourceListPanel } from '@renderer/features/resources/ResourceListPanel';
import { WorkspaceLauncherModal } from '@renderer/features/resources/WorkspaceLauncherModal';
import { TaskListPanel } from '@renderer/features/tasks/TaskListPanel';
import { dataClient } from '@renderer/lib/dataClient';
import { formatLocalDateTime } from '@renderer/lib/format';
import type {
  Category,
  GitRepoStatus,
  Milestone,
  Note,
  Project,
  Resource,
} from '@shared/types';

export type ProjectDetailTab =
  | 'resources'
  | 'tasks'
  | 'milestones'
  | 'notes'
  | 'overview';

interface ProjectDetailViewProps {
  project: Project;
  projects: Project[];
  initialTab?: ProjectDetailTab;
  resources: Resource[];
  resourcesLoading: boolean;
  resourcesError: string | null;
  milestones: Milestone[];
  milestonesLoading: boolean;
  milestonesError: string | null;
  notes: Note[];
  notesLoading: boolean;
  notesError: string | null;
  categories: Category[];
  searchQuery?: string;
  onBack: () => void;
  onEditProject: () => void;
  onTogglePin: () => void;
  onArchiveProject: () => void;
  onDeleteProject: () => void;
  onOpenRootFolder: () => void;
  onRefreshResources: () => void;
  onRefreshMilestonesAndProject: () => void;
  onRefreshNotes: () => void;
  onRefreshCategories: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function ProjectDetailView({
  project,
  projects,
  initialTab = 'resources',
  resources,
  resourcesLoading,
  resourcesError,
  milestones,
  milestonesLoading,
  milestonesError,
  notes,
  notesLoading,
  notesError,
  categories,
  searchQuery = '',
  onBack,
  onEditProject,
  onTogglePin,
  onArchiveProject,
  onDeleteProject,
  onOpenRootFolder,
  onRefreshResources,
  onRefreshMilestonesAndProject,
  onRefreshNotes,
  onRefreshCategories,
  onNotify,
}: ProjectDetailViewProps) {
  const [activeTab, setActiveTab] = useState<ProjectDetailTab>(initialTab);
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);
  const [projectGitStatus, setProjectGitStatus] = useState<GitRepoStatus | null>(null);
  const [projectGitLoading, setProjectGitLoading] = useState(false);

  const loadProjectGitStatus = useCallback(async () => {
    if (!project.rootPath) {
      setProjectGitStatus(null);
      return;
    }
    setProjectGitLoading(true);
    try {
      const res = await dataClient.git.getStatus({ projectId: project.id });
      if (res.ok) {
        setProjectGitStatus(res.data);
      }
    } finally {
      setProjectGitLoading(false);
    }
  }, [project.id, project.rootPath]);

  useEffect(() => {
    void loadProjectGitStatus();
  }, [loadProjectGitStatus]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, project.id]);

  const tabClass = (tab: ProjectDetailTab) =>
    `rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
      activeTab === tab
        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
    }`;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại danh sách dự án</span>
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full"
                style={{ backgroundColor: project.color ?? '#2563eb' }}
              />
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {project.name}
              </h1>
              <ProjectStatusBadge status={project.status} />
              <GitStatusBadge
                gitStatus={projectGitStatus}
                loading={projectGitLoading}
                hideWhenNotRepo
                onRefresh={() => void loadProjectGitStatus()}
              />
            </div>

            {project.rootPath && (
              <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                Root: {project.rootPath}
              </p>
            )}

            <div className="max-w-md pt-1">
              <ProgressBar progress={project.progress} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenRootFolder}
              disabled={!project.rootPath}
              title={
                project.rootPath
                  ? 'Mở thư mục gốc trong Windows Explorer'
                  : 'Chưa gắn Root Folder cho dự án này'
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FolderOpen className="h-4 w-4" />
              <span>Open Root Folder</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspaceModalOpen(true)}
              disabled={resources.length === 0 && !project.rootPath}
              title="Chọn và mở đồng thời nhiều tài nguyên của dự án"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
            >
              <Layers className="h-4 w-4" />
              <span>Open Workspace</span>
            </button>

            <button
              type="button"
              onClick={onTogglePin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {project.isPinned ? (
                <>
                  <Pin className="h-3.5 w-3.5 text-blue-600" />
                  <span>Đã ghim</span>
                </>
              ) : (
                <>
                  <PinOff className="h-3.5 w-3.5" />
                  <span>Ghim</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onEditProject}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Chỉnh sửa</span>
            </button>

            {project.status !== 'ARCHIVED' && (
              <button
                type="button"
                onClick={onArchiveProject}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>Lưu trữ</span>
              </button>
            )}

            <button
              type="button"
              onClick={onDeleteProject}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa</span>
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('resources')}
            className={tabClass('resources')}
          >
            Tài nguyên ({resources.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={tabClass('tasks')}
          >
            Công việc ({project.progress?.totalValidTasks ?? 0})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('milestones')}
            className={tabClass('milestones')}
          >
            Milestones ({milestones.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('notes')}
            className={tabClass('notes')}
          >
            Ghi chú ({notes.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={tabClass('overview')}
          >
            Tổng quan
          </button>
        </div>
      </div>

      {activeTab === 'resources' ? (
        <ResourceListPanel
          projectId={project.id}
          projectRootPath={project.rootPath}
          resources={resources}
          loading={resourcesLoading}
          error={resourcesError}
          searchQuery={searchQuery}
          onRefresh={onRefreshResources}
          onNotify={onNotify}
        />
      ) : activeTab === 'tasks' ? (
        <TaskListPanel
          fixedProjectId={project.id}
          projects={projects}
          milestones={milestones}
          categories={categories}
          searchQuery={searchQuery}
          onTasksChanged={onRefreshMilestonesAndProject}
          onCategoriesChanged={onRefreshCategories}
          onNotify={onNotify}
        />
      ) : activeTab === 'milestones' ? (
        <MilestoneListPanel
          projectId={project.id}
          milestones={milestones}
          loading={milestonesLoading}
          error={milestonesError}
          onRefresh={onRefreshMilestonesAndProject}
          onNotify={onNotify}
        />
      ) : activeTab === 'notes' ? (
        <NoteListPanel
          projectId={project.id}
          notes={notes}
          loading={notesLoading}
          error={notesError}
          searchQuery={searchQuery}
          onRefresh={onRefreshNotes}
          onNotify={onNotify}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Mô tả dự án
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
              {project.description || 'Chưa có mô tả cho dự án này.'}
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Thông tin thời gian
            </h2>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Ngày bắt đầu</span>
                </dt>
                <dd className="font-medium text-slate-800 dark:text-slate-200">
                  {project.startDate ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Hạn hoàn thành</span>
                </dt>
                <dd className="font-medium text-slate-800 dark:text-slate-200">
                  {project.dueDate ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Tạo lúc</dt>
                <dd className="text-slate-700 dark:text-slate-300">
                  {formatLocalDateTime(project.createdAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">Cập nhật lúc</dt>
                <dd className="text-slate-700 dark:text-slate-300">
                  {formatLocalDateTime(project.updatedAt)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      <WorkspaceLauncherModal
        open={workspaceModalOpen}
        project={project}
        resources={resources}
        onClose={() => setWorkspaceModalOpen(false)}
        onCompleted={() => onRefreshResources()}
      />
    </div>
  );
}
