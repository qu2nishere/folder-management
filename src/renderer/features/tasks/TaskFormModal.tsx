import { useEffect, useState, type FormEvent } from 'react';
import { Paperclip, Tag } from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { RichTextEditor } from '@renderer/components/ui/RichTextEditor';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import {
  getResourceTypeLabel,
  getTaskPriorityLabel,
  getTaskStatusLabel,
  useI18n,
} from '@renderer/lib/i18n';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type Category,
  type Milestone,
  type Project,
  type Resource,
  type Task,
  type TaskDetail,
  type TaskPriority,
  type TaskStatus,
} from '@shared/types';

const PROJECT_ROOT_VIRTUAL_ID = '__PROJECT_ROOT__';

function normalizePathKey(p: string): string {
  return p.trim().replace(/[\\/]+$/, '').toLowerCase();
}

interface TaskFormModalProps {
  open: boolean;
  fixedProjectId?: string;
  projects: Project[];
  categories: Category[];
  editingTask: Task | null;
  onClose: () => void;
  onSaved: (task: TaskDetail) => void;
  onOpenCategoryManager: () => void;
}

export function TaskFormModal({
  open,
  fixedProjectId,
  projects,
  categories,
  editingTask,
  onClose,
  onSaved,
  onOpenCategoryManager,
}: TaskFormModalProps) {
  const { t, language } = useI18n();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [milestoneId, setMilestoneId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [selectedResourceIds, setSelectedResourceIds] = useState<string[]>([]);

  const selectedProject = projectId
    ? projects.find((p) => p.id === projectId) ?? null
    : null;

  const [projectMilestones, setProjectMilestones] = useState<Milestone[]>([]);
  const [projectResources, setProjectResources] = useState<Resource[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      setProjectId(editingTask.projectId ?? '');
      setMilestoneId(editingTask.milestoneId ?? '');
      setCategoryId(editingTask.categoryId ?? '');
      setStatus(editingTask.status);
      setPriority(editingTask.priority);
      setDueDate(editingTask.dueDate ?? '');
      setSelectedResourceIds([]);
    } else {
      setTitle('');
      setDescription('');
      setProjectId(fixedProjectId ?? '');
      setMilestoneId('');
      setCategoryId('');
      setStatus('TODO');
      setPriority('MEDIUM');
      setDueDate('');
      setSelectedResourceIds([]);
    }
    setError(null);
  }, [open, editingTask, fixedProjectId]);

  useEffect(() => {
    if (!open) return;
    if (!projectId) {
      setProjectMilestones([]);
      setProjectResources([]);
      setMilestoneId('');
      setSelectedResourceIds([]);
      return;
    }

    let cancelled = false;
    async function loadProjectContext() {
      try {
        const [milestonesRes, resourcesRes] = await Promise.all([
          dataClient.milestones.list({ projectId }),
          dataClient.resources.list({ projectId }),
        ]);
        if (cancelled) return;
        const mList = unwrapResult(milestonesRes);
        const rList = unwrapResult(resourcesRes);
        setProjectMilestones(mList);
        setProjectResources(rList);
        setMilestoneId((prev) => (mList.some((m) => m.id === prev) ? prev : ''));
        setSelectedResourceIds((prev) =>
          prev.filter(
            (rid) =>
              rid === PROJECT_ROOT_VIRTUAL_ID || rList.some((r) => r.id === rid),
          ),
        );
      } catch {
        if (!cancelled) {
          setProjectMilestones([]);
          setProjectResources([]);
        }
      }
    }

    void loadProjectContext();
    return () => {
      cancelled = true;
    };
  }, [open, projectId]);

  function toggleResource(resourceId: string) {
    setSelectedResourceIds((prev) =>
      prev.includes(resourceId)
        ? prev.filter((id) => id !== resourceId)
        : [...prev, resourceId],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const normalizedProjectId = projectId || null;
      const normalizedMilestoneId =
        normalizedProjectId && milestoneId ? milestoneId : null;
      const normalizedCategoryId = categoryId || null;
      const normalizedDesc = description.trim() === '' ? null : description;

      let finalResourceIds: string[] = [];
      if (!editingTask && normalizedProjectId) {
        finalResourceIds = selectedResourceIds.filter(
          (id) => id !== PROJECT_ROOT_VIRTUAL_ID,
        );
        if (
          selectedResourceIds.includes(PROJECT_ROOT_VIRTUAL_ID) &&
          selectedProject?.rootPath
        ) {
          const createdRootRes = unwrapResult(
            await dataClient.resources.create({
              projectId: normalizedProjectId,
              name:
                language === 'en'
                  ? `Root Folder (${selectedProject.name})`
                  : `Thư mục gốc (${selectedProject.name})`,
              type: 'FOLDER',
              target: selectedProject.rootPath,
            }),
          );
          finalResourceIds.push(createdRootRes.id);
        }
      }

      const saved = editingTask
        ? unwrapResult(
            await dataClient.tasks.update({
              id: editingTask.id,
              title: title.trim(),
              description: normalizedDesc,
              projectId: normalizedProjectId,
              milestoneId: normalizedMilestoneId,
              categoryId: normalizedCategoryId,
              status,
              priority,
              dueDate: dueDate || null,
            }),
          )
        : unwrapResult(
            await dataClient.tasks.create({
              title: title.trim(),
              description: normalizedDesc,
              projectId: normalizedProjectId,
              milestoneId: normalizedMilestoneId,
              categoryId: normalizedCategoryId,
              status,
              priority,
              dueDate: dueDate || null,
              resourceIds: finalResourceIds,
            }),
          );

      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu công việc');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={editingTask ? t('taskEditTitle') : t('taskCreateTitle')}
      description={t('taskModalDesc')}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="task-title"
            className="mb-1.5 block text-xs font-semibold text-cozy-forest dark:text-slate-200"
          >
            {t('taskTitleLabel')} <span className="text-red-500">*</span>
          </label>
          <input
            id="task-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('taskTitlePlaceholder')}
            className="w-full rounded-xl border border-cozy-sand bg-white px-3.5 py-2.5 text-sm text-cozy-forest focus:border-cozy-sage focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream"
          />
        </div>

        <RichTextEditor
          id="task-description"
          label={t('taskDescLabel')}
          value={description}
          onChange={setDescription}
          placeholder={t('taskDescPlaceholder')}
          minHeightClass="min-h-[240px]"
          importMdLabel={t('importMdBtn')}
          hintText={t('richEditorHint')}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-project"
              className="mb-1.5 block text-xs font-semibold text-cozy-forest dark:text-slate-200"
            >
              {t('taskProjectLabel')}
            </label>
            <select
              id="task-project"
              disabled={Boolean(fixedProjectId)}
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-xl border border-cozy-sand bg-white px-3 py-2 text-sm text-cozy-forest disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream"
            >
              <option value="">{t('taskStandaloneOption')}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-milestone"
              className="mb-1.5 block text-xs font-semibold text-cozy-forest dark:text-slate-200"
            >
              {t('taskMilestoneLabel')}
            </label>
            <select
              id="task-milestone"
              disabled={!projectId}
              value={milestoneId}
              onChange={(e) => setMilestoneId(e.target.value)}
              className="w-full rounded-xl border border-cozy-sand bg-white px-3 py-2 text-sm text-cozy-forest disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream"
            >
              <option value="">
                {projectId ? t('taskNoMilestoneOption') : t('taskMilestoneProjectOnly')}
              </option>
              {projectMilestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="task-status"
              className="mb-1.5 block text-xs font-semibold text-cozy-forest dark:text-slate-200"
            >
              {t('taskStatusLabel')}
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full rounded-xl border border-cozy-sand bg-white px-3 py-2 text-sm text-cozy-forest dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream"
            >
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {getTaskStatusLabel(s, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-priority"
              className="mb-1.5 block text-xs font-semibold text-cozy-forest dark:text-slate-200"
            >
              {t('taskPriorityLabel')}
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-xl border border-cozy-sand bg-white px-3 py-2 text-sm text-cozy-forest dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream"
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {getTaskPriorityLabel(p, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-due-date"
              className="mb-1.5 block text-xs font-semibold text-cozy-forest dark:text-slate-200"
            >
              {t('taskDueDateLabel')}
            </label>
            <input
              id="task-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-xl border border-cozy-sand bg-white px-3 py-2 text-sm text-cozy-forest dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="task-category"
              className="text-xs font-semibold text-cozy-forest dark:text-slate-200"
            >
              {t('taskCategoryLabel')}
            </label>
            <button
              type="button"
              onClick={onOpenCategoryManager}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-cozy-sage"
            >
              <Tag className="h-3 w-3" />
              <span>{t('taskManageCategories')}</span>
            </button>
          </div>
          <select
            id="task-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full rounded-xl border border-cozy-sand bg-white px-3 py-2 text-sm text-cozy-forest dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream"
          >
            <option value="">{t('taskNoCategoryOption')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {!editingTask && projectId && (() => {
          const rootKey = selectedProject?.rootPath
            ? normalizePathKey(selectedProject.rootPath)
            : null;
          const hasRootResource = Boolean(
            rootKey &&
              projectResources.some(
                (r) =>
                  (r.type === 'FOLDER' || r.type === 'GIT_LOCAL') &&
                  normalizePathKey(r.resolvedTarget ?? r.target) === rootKey,
              ),
          );
          const canSelectRoot = Boolean(selectedProject?.rootPath && !hasRootResource);

          return (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-cozy-forest dark:text-slate-200">
                <Paperclip className="h-3.5 w-3.5 text-cozy-gold" />
                <span>{t('taskAttachResourcesLabel')}</span>
              </div>
              {projectResources.length === 0 && !canSelectRoot ? (
                <p className="rounded-xl border border-dashed border-cozy-sand px-3.5 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {t('taskNoProjectResources')}
                </p>
              ) : (
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-cozy-sand p-2.5 dark:border-slate-800">
                  {canSelectRoot && selectedProject?.rootPath && (
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-cozy-cream dark:hover:bg-slate-800/60">
                      <input
                        type="checkbox"
                        checked={selectedResourceIds.includes(PROJECT_ROOT_VIRTUAL_ID)}
                        onChange={() => toggleResource(PROJECT_ROOT_VIRTUAL_ID)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span className="font-medium text-cozy-forest dark:text-cozy-cream">
                        {language === 'en'
                          ? `Default Root Folder (${selectedProject.name})`
                          : `Thư mục gốc mặc định (${selectedProject.name})`}
                      </span>
                      <span className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {selectedProject.rootPath}
                      </span>
                    </label>
                  )}
                  {projectResources.map((r) => (
                    <label
                      key={r.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-cozy-cream dark:hover:bg-slate-800/60"
                    >
                      <input
                        type="checkbox"
                        checked={selectedResourceIds.includes(r.id)}
                        onChange={() => toggleResource(r.id)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span className="font-medium text-cozy-forest dark:text-cozy-cream">
                        {r.name}
                      </span>
                      <span className="rounded bg-cozy-cream px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {getResourceTypeLabel(r.type, language)}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        <div className="flex justify-end gap-2 border-t border-cozy-sand pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-cozy-sand px-4 py-2 text-sm font-medium text-slate-700 hover:bg-cozy-cream dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t('cancelBtn')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving
              ? t('savingBtn')
              : editingTask
                ? t('taskSaveBtn')
                : t('taskCreateBtn')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
