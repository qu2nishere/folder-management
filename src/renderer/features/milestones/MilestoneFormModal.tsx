import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '@renderer/components/ui/Modal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { MILESTONE_STATUS_LABELS } from '@renderer/lib/format';
import {
  MILESTONE_STATUSES,
  type Milestone,
  type MilestoneStatus,
} from '@shared/types';

interface MilestoneFormModalProps {
  open: boolean;
  projectId: string;
  editingMilestone: Milestone | null;
  onClose: () => void;
  onSaved: (milestone: Milestone) => void;
}

export function MilestoneFormModal({
  open,
  projectId,
  editingMilestone,
  onClose,
  onSaved,
}: MilestoneFormModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<MilestoneStatus>('PLANNED');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingMilestone) {
      setName(editingMilestone.name);
      setDescription(editingMilestone.description ?? '');
      setStatus(editingMilestone.status);
      setDueDate(editingMilestone.dueDate ?? '');
    } else {
      setName('');
      setDescription('');
      setStatus('PLANNED');
      setDueDate('');
    }
    setError(null);
  }, [open, editingMilestone]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const saved = editingMilestone
        ? unwrapResult(
            await dataClient.milestones.update({
              id: editingMilestone.id,
              name: name.trim(),
              description: description.trim() || null,
              status,
              dueDate: dueDate || null,
            }),
          )
        : unwrapResult(
            await dataClient.milestones.create({
              projectId,
              name: name.trim(),
              description: description.trim() || null,
              status,
              dueDate: dueDate || null,
            }),
          );
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu milestone');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={editingMilestone ? 'Chỉnh sửa Milestone' : 'Tạo Milestone mới'}
      description="Nhóm các công việc theo cột mốc quan trọng của dự án để theo dõi tiến độ."
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="milestone-name"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Tên Milestone <span className="text-red-500">*</span>
          </label>
          <input
            id="milestone-name"
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Hoàn thành MVP v0.1, Ra mắt bản Beta..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="milestone-description"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Mô tả
          </label>
          <textarea
            id="milestone-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mục tiêu và kết quả bàn giao của cột mốc..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="milestone-status"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Trạng thái
            </label>
            <select
              id="milestone-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as MilestoneStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {MILESTONE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {MILESTONE_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="milestone-due-date"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Hạn hoàn thành
            </label>
            <input
              id="milestone-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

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
              : editingMilestone
                ? 'Lưu thay đổi'
                : 'Tạo milestone'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
