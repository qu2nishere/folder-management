import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  FolderOpen,
  Link2,
  Paperclip,
  Pencil,
  Unlink,
} from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { RichTextView } from '@renderer/components/ui/RichTextView';
import {
  AvailabilityBadge,
  TaskPriorityBadge,
  TaskStatusBadge,
} from '@renderer/components/ui/StatusBadge';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { formatLocalDateTime } from '@renderer/lib/format';
import { getResourceTypeLabel, useI18n } from '@renderer/lib/i18n';
import type { Category, Milestone, Project, Resource, TaskDetail } from '@shared/types';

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
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [projectResources, setProjectResources] = useState<Resource[]>([]);
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  const [resourceToAttach, setResourceToAttach] = useState('');
  const [busy, setBusy] = useState(false);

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
      void loadDetail();
    } else {
      setDetail(null);
    }
  }, [taskId, loadDetail]);

  const attachedIds = new Set(detail?.resources.map((r) => r.id) ?? []);
  const attachableResources = projectResources.filter((r) => !attachedIds.has(r.id));

  const project = detail?.projectId
    ? projects.find((p) => p.id === detail.projectId) ?? null
    : null;
  const category = detail?.categoryId
    ? categories.find((c) => c.id === detail.categoryId) ?? null
    : null;

  async function handleAttach() {
    if (!detail || !resourceToAttach) return;
    setBusy(true);
    try {
      const updated = unwrapResult(
        await dataClient.resources.attachToTask({
          taskId: detail.id,
          resourceId: resourceToAttach,
        }),
      );
      setDetail(updated);
      setResourceToAttach('');
      onChanged();
      onNotify('success', 'Đã gắn tài nguyên vào Task Context');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể gắn tài nguyên');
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
      onNotify('info', 'Đã gỡ tài nguyên khỏi Task Context');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể gỡ tài nguyên');
    } finally {
      setBusy(false);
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

  async function handleRevealResource(resource: Resource) {
    const res = await dataClient.resources.reveal(resource.id);
    if (!res.ok) {
      onNotify('error', res.error.message);
      return;
    }
    onNotify('info', `Đã hiển thị "${resource.name}" trong Explorer`);
  }

  return (
    <Modal
      open={Boolean(taskId)}
      title={detail ? detail.title : t('taskDetailTitle')}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      {loading || !detail ? (
        <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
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
                  Việc cá nhân (Độc lập)
                </span>
              )}
              {milestone && (
                <span className="rounded-sm border border-cozy-gold/35 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 dark:border-cozy-gold/30 dark:bg-cozy-gold/15 dark:text-cozy-gold">
                  Milestone: {milestone.name}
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

            <button
              type="button"
              onClick={() => {
                onClose();
                onEditTask(detail);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Chỉnh sửa</span>
            </button>
          </div>

          <div className="rounded-xl border border-cozy-sand bg-cozy-cream/55 p-4 text-sm text-cozy-forest dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
            <RichTextView
              content={detail.description}
              emptyText={t('taskDetailNoDesc')}
            />
            <div className="mt-4 flex flex-wrap gap-4 border-t border-cozy-sand/80 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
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
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-cozy-forest dark:text-cozy-cream">
                <Paperclip className="h-4 w-4 text-cozy-gold" />
                <span>
                  {t('taskContextHeading')} ({detail.resources.length})
                </span>
              </h3>
            </div>

            {!detail.projectId ? (
              <p className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Công việc độc lập hiện chưa hỗ trợ gắn tài nguyên ở phiên bản MVP. Hãy gán công việc vào một dự án nếu cần liên kết tài nguyên.
              </p>
            ) : (
              <>
                {attachableResources.length > 0 && (
                  <div className="flex gap-2">
                    <select
                      aria-label="Chọn tài nguyên để gắn vào công việc"
                      value={resourceToAttach}
                      onChange={(e) => setResourceToAttach(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">Chọn tài nguyên của dự án để gắn...</option>
                      {attachableResources.map((r) => (
                        <option key={r.id} value={r.id}>
                          [{getResourceTypeLabel(r.type, language)}] {r.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!resourceToAttach || busy}
                      onClick={handleAttach}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Gắn tài nguyên</span>
                    </button>
                  </div>
                )}

                {detail.resources.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    Chưa có tài nguyên nào gắn với công việc này.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {detail.resources.map((resource) => (
                      <li
                        key={resource.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {resource.name}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {getResourceTypeLabel(resource.type, language)}
                            </span>
                            <AvailabilityBadge availability={resource.availability} />
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {resource.target}
                          </p>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenResource(resource)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Mở</span>
                          </button>
                          {resource.type !== 'URL' && (
                            <button
                              type="button"
                              onClick={() => handleRevealResource(resource)}
                              title="Mở trong Explorer"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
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
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
