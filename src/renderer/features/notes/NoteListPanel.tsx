import { useMemo, useState } from 'react';
import { FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { formatLocalDateTime } from '@renderer/lib/format';
import { useI18n } from '@renderer/lib/i18n';
import type { Note } from '@shared/types';
import { NoteEditorModal } from './NoteEditorModal';

interface NoteListPanelProps {
  projectId: string;
  notes: Note[];
  loading: boolean;
  error: string | null;
  searchQuery?: string;
  onRefresh: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function NoteListPanel({
  projectId,
  notes,
  loading,
  error,
  searchQuery = '',
  onRefresh,
  onNotify,
}: NoteListPanelProps) {
  const { language } = useI18n();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q),
    );
  }, [notes, searchQuery]);

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      unwrapResult(await dataClient.notes.delete(confirmDelete.id));
      setConfirmDelete(null);
      onRefresh();
      onNotify('success', 'Đã xóa ghi chú');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa ghi chú');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {language === 'en' ? 'Project Notes' : 'Ghi chú dự án'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ghi lại quyết định kỹ thuật, checklist hoặc ghi chú nhanh gắn với dự án này.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingNote(null);
            setEditorOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm ghi chú</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <FileText className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Chưa có ghi chú nào
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tạo ghi chú đầu tiên để lưu ngữ cảnh làm việc của dự án ngay tại đây.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              data-testid={`note-item-${note.id}`}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNote(note);
                      setEditorOpen(true);
                    }}
                    className="text-left text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-blue-400"
                  >
                    {note.title}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNote(note);
                        setEditorOpen(true);
                      }}
                      aria-label={`Sửa ghi chú ${note.title}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(note)}
                      aria-label={`Xóa ghi chú ${note.title}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {note.content || '(Ghi chú trống)'}
                </p>
              </div>

              <p className="border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-slate-800">
                Cập nhật: {formatLocalDateTime(note.updatedAt)}
              </p>
            </article>
          ))}
        </div>
      )}

      <NoteEditorModal
        open={editorOpen}
        projectId={projectId}
        editingNote={editingNote}
        onClose={() => setEditorOpen(false)}
        onSaved={() => {
          onRefresh();
          onNotify(
            'success',
            editingNote ? 'Đã cập nhật ghi chú' : 'Đã tạo ghi chú mới',
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Xóa ghi chú này?"
        message={`Bạn có chắc muốn xóa ghi chú "${confirmDelete?.title ?? ''}"?`}
        confirmLabel="Xóa ghi chú"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
