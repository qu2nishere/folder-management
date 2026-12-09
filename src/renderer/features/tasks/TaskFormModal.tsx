import { useEffect, useState, type FormEvent } from 'react';
import { Paperclip, Tag } from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import {
  RESOURCE_TYPE_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from '@renderer/lib/format';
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
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [milestoneId, setMilestoneId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [selectedResourceIds, setSelectedResourceIds] = useState<string[]>([]);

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
          prev.filter((rid) => rList.some((r) => r.id === rid)),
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
      const normalizedMilestoneId = normalizedProjectId && milestoneId ? milestoneId : null;
      const normalizedCategoryId = categoryId || null;

      const saved = editingTask
        ? unwrapResult(
            await dataClient.tasks.update({
              id: editingTask.id,
              title: title.trim(),
              description: description.trim() || null,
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
              description: description.trim() || null,
              projectId: normalizedProjectId,
              milestoneId: normalizedMilestoneId,
              categoryId: normalizedCategoryId,
              status,
              priority,
              dueDate: dueDate || null,
              resourceIds: normalizedProjectId ? selectedResourceIds : [],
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
      title={editingTask ? 'Chỉnh sửa công việc' : 'Tạo công việc mới'}
      description="Công việc có thể gắn với một dự án (kèm milestone & tài nguyên) hoặc là việc cá nhân độc lập."
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="task-title"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Tiêu đề công việc <span className="text-red-500">*</span>
          </label>
          <input
            id="task-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Thiết kế schema SQLite, Ôn tập chương 3..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="task-description"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Mô tả
          </label>
          <textarea
            id="task-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Chi tiết đầu việc, tiêu chí hoàn thành..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="task-project"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Dự án
            </label>
            <select
              id="task-project"
              disabled={Boolean(fixedProjectId)}
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">Việc cá nhân (Độc lập)</option>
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
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Milestone
            </label>
            <select
              id="task-milestone"
              disabled={!projectId}
              value={milestoneId}
              onChange={(e) => setMilestoneId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="">
                {projectId ? 'Không chọn milestone' : 'Chỉ dùng cho task thuộc dự án'}
              </option>
              {projectMilestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="task-status"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Trạng thái
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-priority"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Độ ưu tiên
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-due-date"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Deadline (ngày)
            </label>
            <input
              id="task-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="task-category"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Danh mục (Category)
            </label>
            <button
              type="button"
              onClick={onOpenCategoryManager}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              <Tag className="h-3 w-3" />
              <span>Quản lý danh mục</span>
            </button>
          </div>
          <select
            id="task-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">Không phân loại</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {!editingTask && projectId && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <Paperclip className="h-3.5 w-3.5" />
              <span>Gắn tài nguyên làm Task Context (tùy chọn)</span>
            </div>
            {projectResources.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Dự án này chưa có tài nguyên nào để gắn. Bạn có thể thêm tài nguyên và gắn sau.
              </p>
            ) : (
              <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-800">
                {projectResources.map((r) => (
                  <label
                    key={r.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <input
                      type="checkbox"
                      checked={selectedResourceIds.includes(r.id)}
                      onChange={() => toggleResource(r.id)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {r.name}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {RESOURCE_TYPE_LABELS[r.type]}
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving
              ? 'Đang lưu...'
              : editingTask
                ? 'Lưu thay đổi'
                : 'Tạo công việc'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
