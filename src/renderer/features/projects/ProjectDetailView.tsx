import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  FolderOpen,
  Layers,
  Pencil,
  Pin,
  PinOff,
  Trash2,
  X,
} from 'lucide-react';
import { GitStatusBadge } from '@renderer/components/ui/GitStatusBadge';
import { RichTextEditor } from '@renderer/components/ui/RichTextEditor';
import { RichTextView } from '@renderer/components/ui/RichTextView';
import {
  ProgressBar,
  ProjectStatusBadge,
} from '@renderer/components/ui/StatusBadge';
import { MilestoneListPanel } from '@renderer/features/milestones/MilestoneListPanel';
import { NoteListPanel } from '@renderer/features/notes/NoteListPanel';
import { ResourceListPanel } from '@renderer/features/resources/ResourceListPanel';
import { WorkspaceLauncherModal } from '@renderer/features/resources/WorkspaceLauncherModal';
import { TaskListPanel } from '@renderer/features/tasks/TaskListPanel';
import {
  ExternalAppLogo,
  OpenWithAppModal,
  resolvePreferredExternalApp,
  savePreferredExternalAppId,
} from './OpenWithAppModal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { formatLocalDateTime } from '@renderer/lib/format';
import { useI18n } from '@renderer/lib/i18n';
import type {
  Category,
  ExternalApp,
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
  | 'notes';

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
  const [openWithModalOpen, setOpenWithModalOpen] = useState(false);
  const [openWithResourceId, setOpenWithResourceId] = useState<string | null>(null);
  const [externalApps, setExternalApps] = useState<ExternalApp[]>([]);
  const [preferredAppId, setPreferredAppId] = useState<string | null>(null);
  const [quickLaunchingApp, setQuickLaunchingApp] = useState(false);
  const [projectGitStatus, setProjectGitStatus] = useState<GitRepoStatus | null>(null);
  const [projectGitLoading, setProjectGitLoading] = useState(false);

  const [editingDescription, setEditingDescription] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState(project.description ?? '');
  const [savingDescription, setSavingDescription] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  async function handleCopyRootPath() {
    if (!project.rootPath) return;
    try {
      await navigator.clipboard.writeText(project.rootPath);
      setCopiedPath(true);
      onNotify(
        'success',
        language === 'en'
          ? 'Copied root folder path'
          : 'Đã sao chép đường dẫn thư mục gốc',
      );
      window.setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      onNotify(
        'error',
        language === 'en' ? 'Unable to copy path' : 'Không thể sao chép đường dẫn',
      );
    }
  }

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
    let cancelled = false;
    async function loadExternalApps() {
      try {
        const list = unwrapResult(await dataClient.externalApps.list());
        if (!cancelled) {
          setExternalApps(list);
          const resolved = resolvePreferredExternalApp(list, project.id, true);
          setPreferredAppId(resolved?.id ?? null);
        }
      } catch {
        // Ignore silent app detection failure
      }
    }
    void loadExternalApps();
    return () => {
      cancelled = true;
    };
  }, [project.id]);

  const preferredApp =
    externalApps.find((a) => a.id === preferredAppId && a.available) ??
    resolvePreferredExternalApp(externalApps, project.id, true);

  const hasLocalTarget = Boolean(
    project.rootPath || resources.some((r) => r.type !== 'URL'),
  );

  async function handleQuickOpenWithApp() {
    if (!project.rootPath || !preferredApp) {
      setOpenWithResourceId(null);
      setOpenWithModalOpen(true);
      return;
    }

    setQuickLaunchingApp(true);
    try {
      const res = unwrapResult(
        await dataClient.externalApps.open({
          appId: preferredApp.id,
          projectId: project.id,
        }),
      );
      savePreferredExternalAppId(preferredApp.id, project.id);
      onNotify(
        'success',
        language === 'en'
          ? `Opened "${res.targetLabel}" with ${res.appName}`
          : `Đã mở "${res.targetLabel}" bằng ${res.appName}`,
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : language === 'en'
            ? 'Could not launch application'
            : 'Không thể mở bằng ứng dụng đã chọn',
      );
    } finally {
      setQuickLaunchingApp(false);
    }
  }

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
    `inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
      activeTab === tab
        ? 'border-cozy-sage/45 bg-cozy-sage/18 text-cozy-forest shadow-2xs dark:border-cozy-sage/40 dark:bg-cozy-sage/22 dark:text-cozy-cream'
        : 'border-transparent text-slate-600 hover:bg-cozy-sand/50 hover:text-cozy-forest dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cozy-cream'
    }`;

  return (
    <div className="space-y-4">
      <div className="space-y-3.5 rounded-2xl border border-cozy-sand bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        {/* Row 1: [Back] [Project Name] [Status]  <--->  [Pin | Edit | Archive | Delete] */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              title={t('backToProjects')}
              aria-label={t('backToProjects')}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cozy-sand bg-cozy-cream/70 text-cozy-forest transition hover:border-cozy-sage hover:bg-cozy-sand/50 dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream dark:hover:border-cozy-sage/70 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-cozy-sand/70 dark:ring-slate-700"
                style={{ backgroundColor: project.color ?? '#86A789' }}
              />
              <h1 className="truncate text-xl font-bold text-cozy-forest dark:text-cozy-cream">
                {project.name}
              </h1>
            </div>

            <ProjectStatusBadge status={project.status} />
            <GitStatusBadge
              gitStatus={projectGitStatus}
              loading={projectGitLoading}
              hideWhenNotRepo
              onRefresh={() => void loadProjectGitStatus()}
            />
          </div>

          {/* Segmented action toolbar: Pin | Edit | Archive | Delete */}
          <div
            role="toolbar"
            aria-label={language === 'en' ? 'Project actions' : 'Thanh chức năng dự án'}
            className="inline-flex shrink-0 items-center divide-x divide-cozy-sand overflow-hidden rounded-xl border border-cozy-sand bg-cozy-cream/60 dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-950/70"
          >
            <button
              type="button"
              onClick={onTogglePin}
              title={project.isPinned ? t('pinned') : t('pin')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-cozy-sand/50 dark:text-slate-200 dark:hover:bg-slate-800"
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
              title={t('edit')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-cozy-sand/50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>{t('edit')}</span>
            </button>

            {project.status !== 'ARCHIVED' && (
              <button
                type="button"
                onClick={onArchiveProject}
                title={t('archive')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-cozy-sand/50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>{t('archive')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onDeleteProject}
              title={t('delete')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('delete')}</span>
            </button>
          </div>
        </div>

        {/* Row 2: [ Path bar + Copy icon ]  [ Go to folder ] [ Open Workspace ] */}
        <div className="flex flex-wrap items-stretch gap-2">
          <div className="flex min-w-[240px] flex-1 items-center justify-between gap-2 rounded-xl border border-cozy-sand bg-cozy-cream/70 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-950/75">
            <div className="flex min-w-0 items-center gap-2">
              <span className="shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t('rootFolderLabel')}:
              </span>
              {project.rootPath ? (
                <code
                  title={project.rootPath}
                  className="truncate font-mono text-xs text-cozy-forest dark:text-cozy-cream"
                >
                  {project.rootPath}
                </code>
              ) : (
                <span className="truncate text-xs text-slate-400 italic dark:text-slate-500">
                  {language === 'en'
                    ? 'No root folder linked yet'
                    : 'Chưa gắn đường dẫn thư mục gốc'}
                </span>
              )}
            </div>

            {project.rootPath && (
              <button
                type="button"
                onClick={() => void handleCopyRootPath()}
                title={t('settingsCopyPath')}
                aria-label={t('settingsCopyPath')}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cozy-sand bg-white text-slate-600 transition hover:border-cozy-sage hover:text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-cozy-cream"
              >
                {copiedPath ? (
                  <Check className="h-3.5 w-3.5 text-cozy-sage" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FolderOpen className="h-4 w-4" />
              <span>{t('openRootFolder')}</span>
            </button>

            <div
              className={`inline-flex shrink-0 items-stretch divide-x divide-cozy-gold/45 overflow-hidden rounded-xl border border-cozy-gold/55 bg-amber-50/90 dark:divide-cozy-gold/35 dark:border-cozy-gold/40 dark:bg-cozy-gold/15 ${
                !hasLocalTarget ? 'opacity-50' : ''
              }`}
            >
              <button
                type="button"
                data-testid="open-with-quick-btn"
                onClick={() => void handleQuickOpenWithApp()}
                disabled={!hasLocalTarget || quickLaunchingApp}
                title={
                  !hasLocalTarget
                    ? language === 'en'
                      ? 'Link a root folder or local resource first'
                      : 'Hãy gắn thư mục gốc hoặc tài nguyên cục bộ trước'
                    : preferredApp
                      ? `${t('openWithApp')}: ${preferredApp.name}`
                      : t('openWithApp')
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed dark:text-cozy-gold dark:hover:bg-cozy-gold/25"
              >
                <span>{language === 'en' ? 'Open with' : 'Mở bằng'}</span>
                <ExternalAppLogo app={preferredApp} size="sm" />
              </button>

              <button
                type="button"
                data-testid="open-with-app-btn"
                onClick={() => {
                  setOpenWithResourceId(null);
                  setOpenWithModalOpen(true);
                }}
                disabled={!hasLocalTarget}
                title={
                  language === 'en'
                    ? 'Choose another app or file/folder'
                    : 'Chọn ứng dụng hoặc tệp/thư mục khác'
                }
                aria-label={
                  language === 'en'
                    ? 'Choose application to open project'
                    : 'Chọn ứng dụng để mở dự án'
                }
                className="inline-flex items-center justify-center px-2 py-2 text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed dark:text-cozy-gold dark:hover:bg-cozy-gold/25"
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setWorkspaceModalOpen(true)}
              disabled={resources.length === 0 && !project.rootPath}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cozy-sage/45 bg-cozy-sage/15 px-3 py-2 text-xs font-medium text-cozy-forest transition hover:bg-cozy-sage/25 disabled:cursor-not-allowed disabled:opacity-50 dark:border-cozy-sage/35 dark:text-cozy-cream"
            >
              <Layers className="h-4 w-4 text-blue-600 dark:text-cozy-sage" />
              <span>{t('openWorkspace')}</span>
            </button>
          </div>
        </div>

        {/* Row 3: Full-width Tab Bar + Compact Progress on the right */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cozy-sand/80 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="project-tab-description"
              onClick={() => setActiveTab('description')}
              className={tabClass('description')}
            >
              {t('tabDescription')}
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
          </div>

          <div className="w-full max-w-[220px] shrink-0">
            <ProgressBar progress={project.progress} compact />
          </div>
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
            <RichTextEditor
              id="project-inline-description"
              label={t('projectDescriptionHeading')}
              value={descriptionDraft}
              onChange={setDescriptionDraft}
              minHeightClass="min-h-[320px]"
              placeholder={t('projectDescPlaceholder')}
              importMdLabel={t('importMdBtn')}
              hintText={t('richEditorHint')}
            />
          ) : (
            <>
              <RichTextView
                content={project.description}
                emptyText={t('projectDescriptionEmpty')}
              />

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-cozy-sand/70 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                {project.startDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {t('startDateLabel')}: {project.startDate}
                  </span>
                )}
                {project.dueDate && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {t('dueDateLabel')}: {project.dueDate}
                  </span>
                )}
                <span>
                  {t('updatedAtLabel')}: {formatLocalDateTime(project.updatedAt)}
                </span>
              </div>
            </>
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
          preferredExternalApp={preferredApp}
          onOpenWithApp={(resource) => {
            setOpenWithResourceId(resource.id);
            setOpenWithModalOpen(true);
          }}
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
      ) : (
        <NoteListPanel
          projectId={project.id}
          notes={notes}
          loading={notesLoading}
          error={notesError}
          searchQuery={searchQuery}
          onRefresh={onRefreshNotes}
          onNotify={onNotify}
        />
      )}

      <WorkspaceLauncherModal
        open={workspaceModalOpen}
        project={project}
        resources={resources}
        onClose={() => setWorkspaceModalOpen(false)}
        onCompleted={() => onRefreshResources()}
      />

      <OpenWithAppModal
        open={openWithModalOpen}
        project={project}
        resources={resources}
        initialResourceId={openWithResourceId}
        onAppsChanged={setExternalApps}
        onAppUsed={(app) => {
          if (app.supportsFolder) {
            setPreferredAppId(app.id);
          }
        }}
        onClose={() => {
          setOpenWithModalOpen(false);
          setOpenWithResourceId(null);
        }}
        onNotify={onNotify}
      />
    </div>
  );
}
