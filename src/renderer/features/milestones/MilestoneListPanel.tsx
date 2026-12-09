import { useState } from 'react';
import { Calendar, Flag, Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import {
  MilestoneStatusBadge,
  ProgressBar,
} from '@renderer/components/ui/StatusBadge';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { useI18n } from '@renderer/lib/i18n';
import type { Milestone } from '@shared/types';
import { MilestoneFormModal } from './MilestoneFormModal';

interface MilestoneListPanelProps {
  projectId: string;
  milestones: Milestone[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function MilestoneListPanel({
  projectId,
  milestones,
  loading,
  error,
  onRefresh,
  onNotify,
}: MilestoneListPanelProps) {
  const { language } = useI18n();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Milestone | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Milestone | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleConfirmDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      unwrapResult(await dataClient.milestones.delete(confirmDelete.id));
      setConfirmDelete(null);
      onRefresh();
      onNotify(
        'info',
        `Đã xóa milestone "${confirmDelete.name}" (các công việc liên quan vẫn được giữ nguyên)`,
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể xóa milestone');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {language === 'en' ? 'Project Milestones' : 'Cột mốc dự án'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Theo dõi tiến độ theo từng giai đoạn bàn giao của dự án.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Thêm milestone</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : milestones.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mx-auto mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
            <Flag className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Chưa có milestone nào
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tạo milestone để gom các task theo từng đợt bàn giao và xem phần trăm hoàn thành riêng.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {milestones.map((milestone) => (
            <div
              key={milestone.id}
              data-testid={`milestone-item-${milestone.id}`}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {milestone.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <MilestoneStatusBadge status={milestone.status} />
                      {milestone.dueDate && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Calendar className="h-3 w-3" />
                          <span>Hạn: {milestone.dueDate}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(milestone);
                        setFormOpen(true);
                      }}
                      aria-label={`Sửa milestone ${milestone.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(milestone)}
                      aria-label={`Xóa milestone ${milestone.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {milestone.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {milestone.description}
                  </p>
                )}
              </div>

              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <ProgressBar progress={milestone.progress} />
              </div>
            </div>
          ))}
        </div>
      )}

      <MilestoneFormModal
        open={formOpen}
        projectId={projectId}
        editingMilestone={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          onRefresh();
          onNotify(
            'success',
            editing ? 'Đã cập nhật milestone' : 'Đã tạo milestone mới',
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Xóa milestone này?"
        message={`Bạn có chắc muốn xóa milestone "${confirmDelete?.name ?? ''}"?`}
        safetyNote="Các công việc thuộc milestone này sẽ không bị xóa — chúng chỉ được gỡ khỏi milestone."
        confirmLabel="Xóa milestone"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
