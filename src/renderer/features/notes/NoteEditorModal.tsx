import { useEffect, useState, type FormEvent } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import type { Note } from '@shared/types';

interface NoteEditorModalProps {
  open: boolean;
  projectId: string;
  editingNote: Note | null;
  onClose: () => void;
  onSaved: (note: Note) => void;
}

export function NoteEditorModal({
  open,
  projectId,
  editingNote,
  onClose,
  onSaved,
}: NoteEditorModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingNote) {
      setTitle(editingNote.title);
      setContent(editingNote.content);
    } else {
      setTitle('');
      setContent('');
    }
    setError(null);
  }, [open, editingNote]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const saved = editingNote
        ? unwrapResult(
            await dataClient.notes.update({
              id: editingNote.id,
              title: title.trim(),
              content,
            }),
          )
        : unwrapResult(
            await dataClient.notes.create({
              projectId,
              title: title.trim(),
              content,
            }),
          );
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu ghi chú');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={editingNote ? 'Chỉnh sửa ghi chú' : 'Tạo ghi chú mới'}
      description="Lưu ý tưởng, biên bản họp, checklist kỹ thuật hoặc tài liệu tham khảo nhanh cho dự án."
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="note-title"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Tiêu đề ghi chú <span className="text-red-500">*</span>
          </label>
          <input
            id="note-title"
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Ghi chú kiến trúc API, Quyết định UI..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="note-content"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Nội dung
          </label>
          <textarea
            id="note-content"
            rows={9}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Nhập nội dung ghi chú..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <p className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
          <span>Không lưu mật khẩu, khóa bí mật hoặc token nhạy cảm trong ghi chú.</span>
        </p>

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
            {saving ? 'Đang lưu...' : editingNote ? 'Lưu thay đổi' : 'Tạo ghi chú'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
