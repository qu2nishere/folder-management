import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ExternalLink,
  FolderOpen,
  Link2,
  ListChecks,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Unlink,
} from 'lucide-react';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import { Modal } from '@renderer/components/ui/Modal';
import { RichTextView } from '@renderer/components/ui/RichTextView';
import {
  AvailabilityBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '@renderer/components/ui/StatusBadge';
import {
  ExternalAppLogo,
  OpenWithAppModal,
  resolvePreferredExternalApp,
  savePreferredExternalAppId,
} from '@renderer/features/projects/OpenWithAppModal';
import { ResourceFormModal } from '@renderer/features/resources/ResourceFormModal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { formatLocalDateTime } from '@renderer/lib/format';
import { getResourceTypeLabel, useI18n } from '@renderer/lib/i18n';
import type {
  Category,
  ExternalApp,
  Milestone,
  Project,
  Resource,
  TaskDetail,
} from '@shared/types';

const PROJECT_ROOT_VIRTUAL_ID = '__PROJECT_ROOT__';

function normalizePathKey(p: string): string {
  return p.trim().replace(/[\\/]+$/, '').toLowerCase();
}

interface TaskDetailModalProps {
  taskId: string | null;
  projects: Project[];
  categories: Category[];
  onClose: () => void;
  onEditTask: (task: TaskDetail) => void;
  onChanged: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function TaskDetailModal({
  taskId,
  projects,
  categories,
  onClose,
  onEditTask,
  onChanged,
  onNotify,
}: TaskDetailModalProps) {
  const { t, language } = useI18n();
  const isEn = language === 'en';
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [projectResources, setProjectResources] = useState<Resource[]>([]);
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  const [resourceToAttach, setResourceToAttach] = useState('');
  const [multiAttachOpen, setMultiAttachOpen] = useState(false);
  const [selectedAttachIds, setSelectedAttachIds] = useState<string[]>([]);
  const [resourceModalOpen, setResourceModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [externalApps, setExternalApps] = useState<ExternalApp[]>([]);
  const [preferredAppId, setPreferredAppId] = useState<string | null>(null);
  const [launchingResourceId, setLaunchingResourceId] = useState<string | null>(null);
  const [openWithResourceId, setOpenWithResourceId] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const task = unwrapResult(await dataClient.tasks.get(taskId));
      setDetail(task);

      if (task.projectId) {
        const [resList, msList] = await Promise.all([
          dataClient.resources.list({ projectId: task.projectId }),
          dataClient.milestones.list({ projectId: task.projectId }),
        ]);
        const resources = unwrapResult(resList);
        setProjectResources(resources);
        const milestones = unwrapResult(msList);
        setMilestone(milestones.find((m) => m.id === task.milestoneId) ?? null);
      } else {
        setProjectResources([]);
        setMilestone(null);
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể tải chi tiết công việc',
      );
      onClose();
    } finally {
      setLoading(false);
    }
  }, [taskId, onClose, onNotify]);

  useEffect(() => {
    if (taskId) {
      setResourceToAttach('');
      setMultiAttachOpen(false);
      setSelectedAttachIds([]);
      setResourceModalOpen(false);
      setConfirmDeleteOpen(false);
      setOpenWithResourceId(null);
      void loadDetail();
    } else {
      setDetail(null);
    }
  }, [taskId, loadDetail]);

  const project = detail?.projectId
    ? projects.find((p) => p.id === detail.projectId) ?? null
    : null;
  const category = detail?.categoryId
    ? categories.find((c) => c.id === detail.categoryId) ?? null
    : null;

  useEffect(() => {
    if (!taskId) return;
    let cancelled = false;
    async function loadExternalApps() {
      try {
        const list = unwrapResult(await dataClient.externalApps.list());
        if (!cancelled) {
          setExternalApps(list);
          const resolved = resolvePreferredExternalApp(list, project?.id, true);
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
  }, [taskId, project?.id]);

  const attachedIds = new Set(detail?.resources.map((r) => r.id) ?? []);
  const attachableResources = projectResources.filter((r) => !attachedIds.has(r.id));

  const projectRootKey = project?.rootPath ? normalizePathKey(project.rootPath) : null;
  const hasRootFolderResource = Boolean(
    projectRootKey &&
      projectResources.some(
        (r) =>
          (r.type === 'FOLDER' || r.type === 'GIT_LOCAL') &&
          normalizePathKey(r.resolvedTarget ?? r.target) === projectRootKey,
      ),
  );
  const canAttachProjectRoot = Boolean(project?.rootPath && !hasRootFolderResource);
  const totalAttachableCount = attachableResources.length + (canAttachProjectRoot ? 1 : 0);

  function resolveAppForResource(resource: Resource): ExternalApp | null {
    const isFolder = resource.type === 'FOLDER' || resource.type === 'GIT_LOCAL';
    const current = externalApps.find(
      (a) => a.id === preferredAppId && a.available && (!isFolder || a.supportsFolder),
    );
    if (current) return current;
    return resolvePreferredExternalApp(externalApps, project?.id, isFolder);
  }

  function toggleMultiAttachId(id: string) {
    setSelectedAttachIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function resolveResourceIdForAttach(candidateId: string): Promise<string | null> {
    if (candidateId !== PROJECT_ROOT_VIRTUAL_ID) {
      return candidateId;
    }
    if (!project?.rootPath) {
      return null;
    }
    const created = unwrapResult(
      await dataClient.resources.create({
        projectId: project.id,
        name: isEn
          ? `Root Folder (${project.name})`
          : `Thư mục gốc (${project.name})`,
        type: 'FOLDER',
        target: project.rootPath,
      }),
    );
    setProjectResources((prev) => [created, ...prev]);
    return created.id;
  }

  async function handleAttach() {
    if (!detail || !resourceToAttach) return;
    setBusy(true);
    try {
      const targetResourceId = await resolveResourceIdForAttach(resourceToAttach);
      if (!targetResourceId) return;

      const updated = unwrapResult(
        await dataClient.resources.attachToTask({
          taskId: detail.id,
          resourceId: targetResourceId,
        }),
      );
      setDetail(updated);
      setResourceToAttach('');
      onChanged();
      onNotify(
        'success',
        isEn ? 'Resource attached to task' : 'Đã gắn tài nguyên vào công việc',
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể gắn tài nguyên');
    } finally {
      setBusy(false);
    }
  }

  async function handleAttachMultiple() {
    if (!detail || selectedAttachIds.length === 0) return;
    setBusy(true);
    try {
      let latestDetail: TaskDetail = detail;
      let attachedCount = 0;

      for (const candidateId of selectedAttachIds) {
        const targetResourceId = await resolveResourceIdForAttach(candidateId);
        if (!targetResourceId) continue;
        latestDetail = unwrapResult(
          await dataClient.resources.attachToTask({
            taskId: detail.id,
            resourceId: targetResourceId,
          }),
        );
        attachedCount += 1;
      }

      if (attachedCount > 0) {
        setDetail(latestDetail);
        setSelectedAttachIds([]);
        setMultiAttachOpen(false);
        onChanged();
        onNotify(
          'success',
          isEn
            ? `Attached ${attachedCount} resources to task`
            : `Đã gắn ${attachedCount} tài nguyên vào công việc`,
        );
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể gắn tài nguyên');
    } finally {
      setBusy(false);
    }
  }

  async function handleNewResourceSaved(created: Resource) {
    setProjectResources((prev) =>
      prev.some((r) => r.id === created.id) ? prev : [created, ...prev],
    );
    if (!detail) return;
    setBusy(true);
    try {
      const updated = unwrapResult(
        await dataClient.resources.attachToTask({
          taskId: detail.id,
          resourceId: created.id,
        }),
      );
      setDetail(updated);
      onChanged();
      onNotify(
        'success',
        isEn
          ? `Added and attached "${created.name}"`
          : `Đã thêm và gắn "${created.name}" vào công việc`,
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Đã tạo tài nguyên nhưng chưa gắn được vào công việc',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDetach(resourceId: string) {
    if (!detail) return;
    setBusy(true);
    try {
      const updated = unwrapResult(
        await dataClient.resources.detachFromTask({
          taskId: detail.id,
          resourceId,
        }),
      );
      setDetail(updated);
      onChanged();
      onNotify(
        'info',
        isEn ? 'Resource detached from task' : 'Đã gỡ tài nguyên khỏi công việc',
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể gỡ tài nguyên');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTask() {
    if (!detail) return;
    setDeleting(true);
    try {
      unwrapResult(await dataClient.tasks.delete(detail.id));
      setConfirmDeleteOpen(false);
      onChanged();
      onNotify('success', isEn ? 'Task deleted' : 'Đã xóa công việc');
      onClose();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa công việc');
    } finally {
      setDeleting(false);
    }
  }

  async function handleOpenResource(resource: Resource) {
    const res = await dataClient.resources.open(resource.id);
    if (!res.ok) {
      onNotify('error', res.error.message);
      void loadDetail();
      return;
    }
    onNotify('success', `Đã mở "${resource.name}"`);
    void loadDetail();
  }

  async function handleQuickOpenResourceWithApp(resource: Resource) {
    const app = resolveAppForResource(resource);
    if (!app) {
      setOpenWithResourceId(resource.id);
      return;
    }

    setLaunchingResourceId(resource.id);
    try {
      const res = unwrapResult(
        await dataClient.externalApps.open({
          appId: app.id,
          resourceId: resource.id,
        }),
      );
      savePreferredExternalAppId(app.id, project?.id);
      setPreferredAppId(app.id);
      onNotify(
        'success',
        isEn
          ? `Opened "${res.targetLabel}" with ${res.appName}`
          : `Đã mở "${res.targetLabel}" bằng ${res.appName}`,
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not launch application'
            : 'Không thể mở bằng ứng dụng đã chọn',
      );
    } finally {
      setLaunchingResourceId(null);
    }
  }

  async function handleRevealResource(resource: Resource) {
    const res = await dataClient.resources.reveal(resource.id);
    if (!res.ok) {
      onNotify('error', res.error.message);
      return;
    }
    onNotify('info', `Đã hiển thị "${resource.name}" trong Explorer`);
  }

  const headerActions = detail ? (
    <>
      <button
        type="button"
        data-testid="task-detail-edit-btn"
        onClick={() => {
          onClose();
          onEditTask(detail);
        }}
        title={isEn ? 'Edit task' : 'Chỉnh sửa công việc'}
        aria-label={isEn ? 'Edit task' : 'Chỉnh sửa công việc'}
        className="rounded-sm p-1.5 text-slate-500 transition-colors hover:bg-cozy-sand/55 hover:text-cozy-forest dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cozy-cream"
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        data-testid="task-detail-delete-btn"
        onClick={() => setConfirmDeleteOpen(true)}
        title={isEn ? 'Delete task' : 'Xóa công việc'}
        aria-label={isEn ? 'Delete task' : 'Xóa công việc'}
        className="rounded-sm p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </>
  ) : undefined;

  const headerSubtitle = detail ? (
    <div className="flex flex-wrap items-center gap-1.5">
      <TaskStatusBadge status={detail.status} />
      <TaskPriorityBadge priority={detail.priority} />
      {project ? (
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: project.color ?? '#2563eb' }}
          />
          {project.name}
        </span>
      ) : (
        <span className="rounded-sm bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400">
          {isEn ? 'Standalone Personal Task' : 'Việc cá nhân (Độc lập)'}
        </span>
      )}
      {milestone && (
        <span className="rounded-sm border border-cozy-gold/35 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-cozy-gold/30 dark:bg-cozy-gold/15 dark:text-cozy-gold">
          {isEn ? 'Milestone' : 'Cột mốc'}: {milestone.name}
        </span>
      )}
      {category && (
        <span className="inline-flex items-center gap-1 rounded-sm bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: category.color ?? '#2563eb' }}
          />
          {category.name}
        </span>
      )}
    </div>
  ) : undefined;

  return (
    <>
      <Modal
        open={Boolean(taskId)}
        title={detail ? detail.title : t('taskDetailTitle')}
        titleClassName="text-xl font-bold leading-snug tracking-tight text-cozy-forest dark:text-cozy-cream"
        headerSubtitle={headerSubtitle}
        headerActions={headerActions}
        disableEscape={confirmDeleteOpen || Boolean(openWithResourceId) || resourceModalOpen}
        onClose={onClose}
        maxWidthClass="max-w-3xl"
      >
        {loading || !detail ? (
          <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl border border-cozy-sand bg-cozy-cream/55 p-4 text-sm text-cozy-forest dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
              <RichTextView
                content={detail.description}
                emptyText={t('taskDetailNoDesc')}
              />
              <div className="mt-4 flex flex-wrap gap-4 border-t border-cozy-sand/80 pt-3 text-xs text-slate-500 tabular-nums dark:border-slate-800 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {t('taskDueDateLabel')}: {detail.dueDate ?? t('noDueDate')}
                </span>
                {detail.completedAt && (
                  <span>
                    {t('taskCompletedAt')}: {formatLocalDateTime(detail.completedAt)}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-cozy-forest dark:text-cozy-cream">
                  <Paperclip className="h-4 w-4 text-cozy-gold" />
                  <span>
                    {t('taskContextHeading')} ({detail.resources.length})
                  </span>
                </h3>

                {detail.projectId && (
                  <div className="flex items-center gap-1.5">
                    {totalAttachableCount >= 2 && (
                      <button
                        type="button"
                        data-testid="task-detail-multi-attach-toggle"
                        onClick={() => {
                          setMultiAttachOpen((prev) => !prev);
                          setSelectedAttachIds([]);
                        }}
                        className={`inline-flex h-8 items-center gap-1 rounded-sm border px-2.5 text-xs font-medium transition-colors ${
                          multiAttachOpen
                            ? 'border-cozy-sage bg-cozy-sage/15 text-cozy-forest dark:text-cozy-cream'
                            : 'border-cozy-sand bg-white text-slate-600 hover:bg-cozy-cream dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                        }`}
                      >
                        <ListChecks className="h-3.5 w-3.5" />
                        <span>{isEn ? 'Select multiple' : 'Chọn nhiều'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid="task-detail-new-resource-btn"
                      onClick={() => setResourceModalOpen(true)}
                      className="inline-flex h-8 items-center gap-1 rounded-sm border border-cozy-sand bg-white px-2.5 text-xs font-medium text-cozy-forest transition-colors hover:bg-cozy-cream dark:border-slate-700 dark:bg-slate-900 dark:text-cozy-cream dark:hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Add resource' : 'Thêm tài nguyên'}</span>
                    </button>
                  </div>
                )}
              </div>

              {!detail.projectId ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  Công việc độc lập hiện chưa hỗ trợ gắn tài nguyên ở phiên bản MVP. Hãy gán công việc vào một dự án nếu cần liên kết tài nguyên.
                </p>
              ) : (
                <>
                  {totalAttachableCount > 0 && multiAttachOpen && (
                    <div
                      data-testid="task-detail-multi-attach-panel"
                      className="space-y-2.5 rounded-sm border border-cozy-sand bg-cozy-cream/55 p-3 dark:border-slate-700 dark:bg-slate-950/60"
                    >
                      <div className="max-h-44 space-y-1 overflow-y-auto">
                        {canAttachProjectRoot && project?.rootPath && (
                          <label className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-white dark:hover:bg-slate-900">
                            <input
                              type="checkbox"
                              checked={selectedAttachIds.includes(PROJECT_ROOT_VIRTUAL_ID)}
                              onChange={() => toggleMultiAttachId(PROJECT_ROOT_VIRTUAL_ID)}
                              className="h-3.5 w-3.5 rounded-sm border-slate-300"
                            />
                            <span className="font-medium text-cozy-forest dark:text-cozy-cream">
                              {isEn
                                ? `Default Root Folder (${project.name})`
                                : `Thư mục gốc mặc định (${project.name})`}
                            </span>
                            <span className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                              {project.rootPath}
                            </span>
                          </label>
                        )}
                        {attachableResources.map((r) => (
                          <label
                            key={r.id}
                            className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-white dark:hover:bg-slate-900"
                          >
                            <input
                              type="checkbox"
                              checked={selectedAttachIds.includes(r.id)}
                              onChange={() => toggleMultiAttachId(r.id)}
                              className="h-3.5 w-3.5 rounded-sm border-slate-300"
                            />
                            <span className="font-medium text-cozy-forest dark:text-cozy-cream">
                              {r.name}
                            </span>
                            <span className="rounded-sm bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {getResourceTypeLabel(r.type, language)}
                            </span>
                          </label>
                        ))}
                      </div>
                      <div className="flex items-center justify-end gap-2 border-t border-cozy-sand/80 pt-2 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setMultiAttachOpen(false);
                            setSelectedAttachIds([]);
                          }}
                          className="rounded-sm border border-cozy-sand px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {t('cancelBtn')}
                        </button>
                        <button
                          type="button"
                          data-testid="task-detail-attach-selected-btn"
                          disabled={selectedAttachIds.length === 0 || busy}
                          onClick={() => void handleAttachMultiple()}
                          className="inline-flex items-center gap-1.5 rounded-sm bg-blue-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span>
                            {isEn
                              ? `Attach selected (${selectedAttachIds.length})`
                              : `Gắn đã chọn (${selectedAttachIds.length})`}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {totalAttachableCount > 0 && !multiAttachOpen && (
                    <div className="flex gap-2">
                      <select
                        aria-label="Chọn tài nguyên để gắn vào công việc"
                        value={resourceToAttach}
                        onChange={(e) => setResourceToAttach(e.target.value)}
                        className="h-9 flex-1 rounded-lg border border-cozy-sand bg-white px-3 text-xs text-cozy-forest dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream"
                      >
                        <option value="">
                          {isEn
                            ? 'Select a project resource to attach...'
                            : 'Chọn tài nguyên của dự án để gắn...'}
                        </option>
                        {canAttachProjectRoot && project?.rootPath && (
                          <option value={PROJECT_ROOT_VIRTUAL_ID}>
                            {isEn
                              ? `[Default Root Folder] ${project.rootPath}`
                              : `[Thư mục gốc mặc định] ${project.rootPath}`}
                          </option>
                        )}
                        {attachableResources.map((r) => (
                          <option key={r.id} value={r.id}>
                            [{getResourceTypeLabel(r.type, language)}] {r.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        data-testid="task-detail-attach-resource-btn"
                        disabled={!resourceToAttach || busy}
                        onClick={handleAttach}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        <span>{t('taskAttachBtn')}</span>
                      </button>
                    </div>
                  )}

                  {detail.resources.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-cozy-sand px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <p>
                        {isEn
                          ? 'No resources attached to this task yet.'
                          : 'Chưa có tài nguyên nào gắn với công việc này.'}
                      </p>
                      {canAttachProjectRoot && project?.rootPath && (
                        <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                          {isEn
                            ? 'You can pick the project default root folder from the dropdown above.'
                            : 'Bạn có thể chọn Thư mục gốc mặc định của dự án ở danh sách phía trên để gắn nhanh.'}
                        </p>
                      )}
                    </div>
                  ) : (
                    <ul className="space-y-2">
                      {detail.resources.map((resource) => {
                        const rowPreferredApp =
                          resource.type !== 'URL'
                            ? resolveAppForResource(resource)
                            : null;
                        return (
                          <li
                            key={resource.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cozy-sand bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-medium text-cozy-forest dark:text-cozy-cream">
                                  {resource.name}
                                </span>
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {getResourceTypeLabel(resource.type, language)}
                                </span>
                                <AvailabilityBadge availability={resource.availability} />
                              </div>
                              <p
                                title={resource.resolvedTarget ?? resource.target}
                                className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400"
                              >
                                {resource.resolvedTarget ?? resource.target}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpenResource(resource)}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>Mở</span>
                              </button>

                              {resource.type !== 'URL' && (
                                <div className="inline-flex shrink-0 items-stretch divide-x divide-cozy-gold/45 overflow-hidden rounded-sm border border-cozy-gold/55 bg-amber-50/90 dark:divide-cozy-gold/35 dark:border-cozy-gold/40 dark:bg-cozy-gold/15">
                                  <button
                                    type="button"
                                    data-testid={`task-resource-open-with-quick-${resource.id}`}
                                    disabled={launchingResourceId === resource.id}
                                    onClick={() =>
                                      void handleQuickOpenResourceWithApp(resource)
                                    }
                                    title={
                                      rowPreferredApp
                                        ? `${isEn ? 'Open with' : 'Mở bằng'} ${rowPreferredApp.name}`
                                        : isEn
                                          ? 'Open with App'
                                          : 'Mở bằng ứng dụng'
                                    }
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-50 dark:text-cozy-gold dark:hover:bg-cozy-gold/25"
                                  >
                                    <span>{isEn ? 'Open with' : 'Mở bằng'}</span>
                                    <ExternalAppLogo app={rowPreferredApp} size="sm" />
                                  </button>
                                  <button
                                    type="button"
                                    data-testid={`task-resource-open-with-menu-${resource.id}`}
                                    onClick={() => setOpenWithResourceId(resource.id)}
                                    title={
                                      isEn
                                        ? 'Choose another application'
                                        : 'Chọn ứng dụng khác'
                                    }
                                    aria-label={`Chọn ứng dụng mở ${resource.name}`}
                                    className="inline-flex items-center justify-center px-1.5 py-1.5 text-amber-900 transition-colors hover:bg-amber-100 dark:text-cozy-gold dark:hover:bg-cozy-gold/25"
                                  >
                                    <ChevronDown className="h-3 w-3" />
                                  </button>
                                </div>
                              )}

                              {resource.type !== 'URL' && (
                                <button
                                  type="button"
                                  onClick={() => handleRevealResource(resource)}
                                  title="Mở trong Explorer"
                                  aria-label={`Mở ${resource.name} trong Explorer`}
                                  className="rounded-lg border border-cozy-sand p-1.5 text-slate-600 hover:bg-cozy-cream dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                >
                                  <FolderOpen className="h-3.5 w-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDetach(resource.id)}
                                title="Gỡ khỏi công việc"
                                aria-label={`Gỡ ${resource.name} khỏi công việc`}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                              >
                                <Unlink className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={isEn ? 'Delete this task?' : 'Xóa công việc này?'}
        message={
          isEn
            ? `Are you sure you want to delete "${detail?.title ?? ''}"?`
            : `Bạn có chắc muốn xóa công việc "${detail?.title ?? ''}"?`
        }
        safetyNote={
          isEn
            ? 'Data safety: Deleting a task only removes its task links and never deletes any local files or folders.'
            : 'Xóa công việc chỉ gỡ liên kết tài nguyên trong ứng dụng và tuyệt đối không xóa tệp hay thư mục gốc trên ổ đĩa.'
        }
        confirmLabel={isEn ? 'Delete task' : 'Xóa công việc'}
        destructive
        busy={deleting}
        onConfirm={() => void handleDeleteTask()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      <OpenWithAppModal
        open={Boolean(openWithResourceId)}
        project={project}
        resources={detail?.resources ?? []}
        initialResourceId={openWithResourceId}
        onAppsChanged={setExternalApps}
        onAppUsed={(app) => {
          setPreferredAppId(app.id);
        }}
        onClose={() => setOpenWithResourceId(null)}
        onNotify={onNotify}
      />

      {detail?.projectId && (
        <ResourceFormModal
          open={resourceModalOpen}
          defaultProjectId={detail.projectId}
          defaultRootPath={project?.rootPath ?? null}
          projects={projects}
          editingResource={null}
          onClose={() => setResourceModalOpen(false)}
          onSaved={(created) => void handleNewResourceSaved(created)}
        />
      )}
    </>
  );
}
