import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { getLocalTodayIso, toLocalDateKey } from '@shared/domain';
import type { Project, Schedule } from '@shared/types';

interface ScheduleFormModalProps {
  open: boolean;
  projects: Project[];
  defaultDateKey?: string;
  editingSchedule: Schedule | null;
  onClose: () => void;
  onSaved: () => void;
  onDeleted?: () => void;
}

function toLocalTimeString(isoUtc: string): string {
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return '09:00';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function combineLocalToUtcIso(dateIso: string, timeHHMM: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0).toISOString();
}

export function ScheduleFormModal({
  open,
  projects,
  defaultDateKey,
  editingSchedule,
  onClose,
  onSaved,
  onDeleted,
}: ScheduleFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [date, setDate] = useState(getLocalTodayIso());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingSchedule) {
      setTitle(editingSchedule.title);
      setDescription(editingSchedule.description ?? '');
      setProjectId(editingSchedule.projectId ?? '');
      setDate(toLocalDateKey(editingSchedule.startAt) || getLocalTodayIso());
      setStartTime(toLocalTimeString(editingSchedule.startAt));
      setEndTime(toLocalTimeString(editingSchedule.endAt));
    } else {
      setTitle('');
      setDescription('');
      setProjectId('');
      setDate(defaultDateKey || getLocalTodayIso());
      setStartTime('09:00');
      setEndTime('10:00');
    }
    setError(null);
  }, [open, editingSchedule, defaultDateKey]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const startAt = combineLocalToUtcIso(date, startTime);
    const endAt = combineLocalToUtcIso(date, endTime);
    if (Date.parse(endAt) <= Date.parse(startAt)) {
      setError('Giờ kết thúc phải sau giờ bắt đầu');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        projectId: projectId || null,
        startAt,
        endAt,
      };

      if (editingSchedule) {
        unwrapResult(
          await dataClient.schedules.update({
            id: editingSchedule.id,
            ...payload,
          }),
        );
      } else {
        unwrapResult(await dataClient.schedules.create(payload));
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu sự kiện lịch');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingSchedule) return;
    setSaving(true);
    setError(null);
    try {
      unwrapResult(await dataClient.schedules.delete(editingSchedule.id));
      onDeleted?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa sự kiện lịch');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={editingSchedule ? 'Chi tiết / Sửa lịch cá nhân' : 'Thêm lịch cá nhân mới'}
      description="Sự kiện có khung giờ được lưu chuẩn UTC và hiển thị theo múi giờ máy tính của bạn."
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
            htmlFor="schedule-title"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Tiêu đề sự kiện <span className="text-red-500">*</span>
          </label>
          <input
            id="schedule-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Review sprint, Họp nhóm, Tự học React..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="schedule-date"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Ngày
            </label>
            <input
              id="schedule-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="schedule-start"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Bắt đầu
            </label>
            <input
              id="schedule-start"
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="schedule-end"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Kết thúc
            </label>
            <input
              id="schedule-end"
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="schedule-project"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Gắn dự án (tùy chọn)
          </label>
          <select
            id="schedule-project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">Lịch cá nhân (không gắn dự án)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="schedule-description"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Mô tả
          </label>
          <textarea
            id="schedule-description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Nội dung buổi làm việc, ghi chú chuẩn bị..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          {editingSchedule ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa lịch</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex gap-2">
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
                : editingSchedule
                  ? 'Lưu thay đổi'
                  : 'Tạo sự kiện'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
