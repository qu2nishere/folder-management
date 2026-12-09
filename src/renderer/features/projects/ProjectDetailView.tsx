import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Calendar,
  Check,
  FileText,
  FolderOpen,
  Layers,
  Pencil,
  Pin,
  PinOff,
  Trash2,
  X,
} from 'lucide-react';
import { GitStatusBadge } from '@renderer/components/ui/GitStatusBadge';
import { MarkdownEditor } from '@renderer/components/ui/MarkdownEditor';
import { MarkdownView } from '@renderer/components/ui/MarkdownView';
import {
  ProgressBar,
  ProjectStatusBadge,
} from '@renderer/components/ui/StatusBadge';
import { MilestoneListPanel } from '@renderer/features/milestones/MilestoneListPanel';
import { NoteListPanel } from '@renderer/features/notes/NoteListPanel';
import { ResourceListPanel } from '@renderer/features/resources/ResourceListPanel';
import { WorkspaceLauncherModal } from '@renderer/features/resources/WorkspaceLauncherModal';
import { TaskListPanel } from '@renderer/features/tasks/TaskListPanel';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { formatLocalDateTime } from '@renderer/lib/format';
import { useI18n } from '@renderer/lib/i18n';
import type {
  Category,
  GitRepoStatus,
  Milestone,
  Note,
  Project,
  Resource,
} from '@shared/types';

export type ProjectDetailTab =
  | 'description'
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
  initialTab = 'description',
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
  const { t, language } = useI18n();
  const [activeTab, setActiveTab] = useState<ProjectDetailTab>(initialTab);
  const [workspaceModalOpen, setWorkspaceModalOpen] = useState(false);
  const [projectGitStatus, setProjectGitStatus] = useState<GitRepoStatus | null>(null);
  const [projectGitLoading, setProjectGitLoading] = useState(false);

  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState(project.description ?? '');
  const [savingDescription, setSavingDescription] = useState(false);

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
    setEditingDescription(false);
    setDescriptionDraft(project.description ?? '');
  }, [initialTab, project.id]);

  useEffect(() => {
    if (!editingDescription) {
      setDescriptionDraft(project.description ?? '');
    }
  }, [project.description, editingDescription]);

  async function handleSaveDescription() {
    setSavingDescription(true);
    try {
      unwrapResult(
        await dataClient.projects.update({
          id: project.id,
          description: descriptionDraft.trim() === '' ? null : descriptionDraft,
        }),
      );
      setEditingDescription(false);
      onRefreshMilestonesAndProject();
      onNotify('success', t('descriptionSavedMsg'));
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể lưu mô tả dự án',
      );
    } finally {
      setSavingDescription(false);
    }
  }

  const tabClass = (tab: ProjectDetailTab) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
      activeTab === tab
        ? 'bg-cozy-sage/20 text-cozy-forest dark:bg-cozy-sage/25 dark:text-cozy-cream'
        : 'text-slate-600 hover:bg-cozy-sand/50 dark:text-slate-400 dark:hover:bg-slate-800'
    }`;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-cozy-sand bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-cozy-forest dark:text-slate-400 dark:hover:text-cozy-cream"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t('backToProjects')}</span>
            </button>

            <div className="flex flex-wrap items-center gap-3">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full"
                style={{ backgroundColor: project.color ?? '#86A789' }}
              />
              <h1 className="text-xl font-bold text-cozy-forest dark:text-cozy-cream">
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
                {t('rootFolderLabel')}: {project.rootPath}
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
                  ? t('openRootFolder')
                  : language === 'en'
                    ? 'No root folder linked to this project'
                    : 'Chưa gắn thư mục gốc cho dự án này'
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FolderOpen className="h-4 w-4" />
              <span>{t('openRootFolder')}</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspaceModalOpen(true)}
              disabled={resources.length === 0 && !project.rootPath}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cozy-sage/45 bg-cozy-sage/15 px-3.5 py-2 text-xs font-medium text-cozy-forest hover:bg-cozy-sage/25 disabled:cursor-not-allowed disabled:opacity-50 dark:border-cozy-sage/35 dark:text-cozy-cream"
            >
              <Layers className="h-4 w-4 text-blue-600 dark:text-cozy-sage" />
              <span>{t('openWorkspace')}</span>
            </button>

            <button
              type="button"
              onClick={onTogglePin}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cozy-sand px-3 py-2 text-xs font-medium text-slate-700 hover:bg-cozy-cream dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {project.isPinned ? (
                <>
                  <Pin className="h-3.5 w-3.5 text-cozy-gold" />
                  <span>{t('pinned')}</span>
                </>
              ) : (
                <>
                  <PinOff className="h-3.5 w-3.5" />
                  <span>{t('pin')}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onEditProject}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cozy-sand px-3 py-2 text-xs font-medium text-slate-700 hover:bg-cozy-cream dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{t('edit')}</span>
            </button>

            {project.status !== 'ARCHIVED' && (
              <button
                type="button"
                onClick={onArchiveProject}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cozy-sand px-3 py-2 text-xs font-medium text-slate-700 hover:bg-cozy-cream dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>{t('archive')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onDeleteProject}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('delete')}</span>
            </button>
          </div>
        </div>

        {/* Project Detail Tabs — Description FIRST */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-cozy-sand/80 pt-3 dark:border-slate-800">
          <button
            type="button"
            data-testid="project-tab-description"
            onClick={() => setActiveTab('description')}
            className={tabClass('description')}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{t('tabDescription')}</span>
          </button>

          <button
            type="button"
            data-testid="project-tab-resources"
            onClick={() => setActiveTab('resources')}
            className={tabClass('resources')}
          >
            {t('tabResources')} ({resources.length})
          </button>

          <button
            type="button"
            data-testid="project-tab-tasks"
            onClick={() => setActiveTab('tasks')}
            className={tabClass('tasks')}
          >
            {t('tabTasks')} ({project.progress?.totalValidTasks ?? 0})
          </button>

          <button
            type="button"
            data-testid="project-tab-milestones"
            onClick={() => setActiveTab('milestones')}
            className={tabClass('milestones')}
          >
            {t('tabMilestones')} ({milestones.length})
          </button>

          <button
            type="button"
            data-testid="project-tab-notes"
            onClick={() => setActiveTab('notes')}
            className={tabClass('notes')}
          >
            {t('tabNotes')} ({notes.length})
          </button>

          <button
            type="button"
            data-testid="project-tab-overview"
            onClick={() => setActiveTab('overview')}
            className={tabClass('overview')}
          >
            {t('tabInfo')}
          </button>
        </div>
      </div>

      {activeTab === 'description' ? (
        <section
          data-testid="project-description-panel"
          className="rounded-2xl border border-cozy-sand bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-cozy-sand/70 pb-3 dark:border-slate-800">
            <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
              {t('projectDescriptionHeading')}
            </h2>

            {!editingDescription ? (
              <button
                type="button"
                data-testid="edit-project-description-btn"
                onClick={() => {
                  setDescriptionDraft(project.description ?? '');
                  setEditingDescription(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cozy-sand px-3 py-1.5 text-xs font-medium text-cozy-forest hover:bg-cozy-cream dark:border-slate-700 dark:text-cozy-cream dark:hover:bg-slate-800"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{t('editDescriptionBtn')}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingDescription}
                  onClick={() => {
                    setEditingDescription(false);
                    setDescriptionDraft(project.description ?? '');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-cozy-sand px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-cozy-cream dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{t('cancelBtn')}</span>
                </button>
                <button
                  type="button"
                  data-testid="save-project-description-btn"
                  disabled={savingDescription}
                  onClick={() => void handleSaveDescription()}
                  className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {savingDescription ? t('savingBtn') : t('saveDescriptionBtn')}
                  </span>
                </button>
              </div>
            )}
          </div>

          {editingDescription ? (
            <MarkdownEditor
              id="project-inline-description"
              label={t('projectDescriptionHeading')}
              value={descriptionDraft}
              onChange={setDescriptionDraft}
              minHeightClass="min-h-[320px]"
              placeholder={
                language === 'en'
                  ? 'Write project overview or paste an entire README.md / PDD document here...'
                  : 'Viết mô tả dự án hoặc dán nguyên nội dung tệp README.md / tài liệu thiết kế vào đây...'
              }
              writeLabel={t('mdWrite')}
              splitLabel={t('mdSplit')}
              previewLabel={t('mdPreview')}
              markdownHint={t('mdHint')}
              emptyPreviewText={t('mdEmptyPreview')}
            />
          ) : (
            <MarkdownView
              content={project.description}
              emptyText={t('projectDescriptionEmpty')}
            />
          )}
        </section>
      ) : activeTab === 'resources' ? (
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
          <div className="rounded-2xl border border-cozy-sand bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-semibold text-cozy-forest dark:text-cozy-cream">
              {t('projectDescriptionHeading')}
            </h2>
            <MarkdownView
              content={project.description}
              emptyText={t('projectDescriptionEmpty')}
            />
          </div>

          <div className="space-y-3 rounded-2xl border border-cozy-sand bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-cozy-forest dark:text-cozy-cream">
              {t('timeInfoHeading')}
            </h2>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{t('startDateLabel')}</span>
                </dt>
                <dd className="font-medium text-slate-800 dark:text-slate-200">
                  {project.startDate ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-slate-500">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{t('dueDateLabel')}</span>
                </dt>
                <dd className="font-medium text-slate-800 dark:text-slate-200">
                  {project.dueDate ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">{t('createdAtLabel')}</dt>
                <dd className="text-slate-700 dark:text-slate-300">
                  {formatLocalDateTime(project.createdAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500">{t('updatedAtLabel')}</dt>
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
