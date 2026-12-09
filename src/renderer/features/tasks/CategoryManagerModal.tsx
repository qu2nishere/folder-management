import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import { Modal } from '@renderer/components/ui/Modal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { PROJECT_COLORS } from '@shared/constants';
import type { Category } from '@shared/types';

interface CategoryManagerModalProps {
  open: boolean;
  categories: Category[];
  onClose: () => void;
  onChanged: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function CategoryManagerModal({
  open,
  categories,
  onClose,
  onChanged,
  onNotify,
}: CategoryManagerModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(PROJECT_COLORS[0]);
  const [editing, setEditing] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  function resetForm() {
    setName('');
    setColor(PROJECT_COLORS[0]);
    setEditing(null);
    setError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editing) {
        unwrapResult(
          await dataClient.categories.update({
            id: editing.id,
            name: name.trim(),
            color,
          }),
        );
        onNotify('success', `Đã cập nhật danh mục "${name.trim()}"`);
      } else {
        unwrapResult(
          await dataClient.categories.create({
            name: name.trim(),
            color,
          }),
        );
        onNotify('success', `Đã tạo danh mục "${name.trim()}"`);
      }
      resetForm();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu danh mục');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      unwrapResult(await dataClient.categories.delete(confirmDelete.id));
      onNotify(
        'info',
        `Đã xóa danh mục "${confirmDelete.name}" (các công việc liên quan vẫn được giữ nguyên)`,
      );
      if (editing?.id === confirmDelete.id) resetForm();
      setConfirmDelete(null);
      onChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa danh mục');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Modal
        open={open}
        title="Quản lý danh mục công việc (Categories)"
        description="Phân loại công việc theo nhóm như Frontend, Backend, Học tập, Cá nhân..."
        onClose={() => {
          resetForm();
          onClose();
        }}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-5">
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
          >
            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                {error}
              </p>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tên danh mục mới..."
                aria-label="Tên danh mục"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editing ? 'Cập nhật' : 'Thêm'}</span>
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                >
                  Hủy
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Màu:</span>
              {PROJECT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Chọn màu danh mục ${hex}`}
                  className={`h-5 w-5 rounded-full ${
                    color === hex
                      ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </form>

          {categories.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Chưa có danh mục nào. Hãy thêm danh mục đầu tiên ở trên.
            </p>
          ) : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {categories.map((cat) => (
                <li
                  key={cat.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: cat.color ?? '#2563eb' }}
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {cat.name}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      <Tag className="h-2.5 w-2.5" />
                      {cat.taskCount ?? 0} task
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(cat);
                        setName(cat.name);
                        setColor(cat.color ?? PROJECT_COLORS[0]);
                        setError(null);
                      }}
                      aria-label={`Sửa danh mục ${cat.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(cat)}
                      aria-label={`Xóa danh mục ${cat.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Xóa danh mục này?"
        message={`Bạn có chắc muốn xóa danh mục "${confirmDelete?.name ?? ''}"?`}
        safetyNote="Các công việc đang gắn danh mục này sẽ không bị xóa — chỉ gỡ bỏ nhãn danh mục."
        confirmLabel="Xóa danh mục"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </>
  );
}
