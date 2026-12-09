import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderOpen,
  Layers,
} from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { AvailabilityBadge } from '@renderer/components/ui/StatusBadge';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { RESOURCE_TYPE_LABELS } from '@renderer/lib/format';
import { MAX_WORKSPACE_BATCH_OPEN } from '@shared/constants';
import type {
  Project,
  Resource,
  WorkspaceBatchOpenResult,
} from '@shared/types';

interface WorkspaceLauncherModalProps {
  open: boolean;
  project: Project;
  resources: Resource[];
  onClose: () => void;
  onCompleted: () => void;
}

export function WorkspaceLauncherModal({
  open,
  project,
  resources,
  onClose,
  onCompleted,
}: WorkspaceLauncherModalProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeRootFolder, setIncludeRootFolder] = useState(Boolean(project.rootPath));
  const [saveSelection, setSaveSelection] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WorkspaceBatchOpenResult | null>(null);

  useEffect(() => {
    if (!open) return;
    const defaults = resources
      .filter((r) => r.inWorkspace !== false && r.availability !== 'MISSING')
      .slice(0, MAX_WORKSPACE_BATCH_OPEN)
      .map((r) => r.id);
    setSelectedIds(defaults);
    setIncludeRootFolder(Boolean(project.rootPath));
    setSaveSelection(true);
    setError(null);
    setResult(null);
  }, [open, project.rootPath, resources]);

  function toggleResource(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_WORKSPACE_BATCH_OPEN) {
        setError(`Chỉ được chọn tối đa ${MAX_WORKSPACE_BATCH_OPEN} tài nguyên mỗi lần mở`);
        return prev;
      }
      setError(null);
      return [...prev, id];
    });
  }

  function handleSelectAll() {
    setError(null);
    setSelectedIds(resources.slice(0, MAX_WORKSPACE_BATCH_OPEN).map((r) => r.id));
  }

  function handleClearAll() {
    setError(null);
    setSelectedIds([]);
  }

  const totalSelected = selectedIds.length + (includeRootFolder && project.rootPath ? 1 : 0);

  async function handleLaunch() {
    setError(null);
    setLaunching(true);
    try {
      const batchResult = unwrapResult(
        await dataClient.resources.openBatch({
          projectId: project.id,
          resourceIds: selectedIds,
          includeRootFolder: Boolean(includeRootFolder && project.rootPath),
          saveSelection,
        }),
      );
      setResult(batchResult);
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể mở Workspace');
    } finally {
      setLaunching(false);
    }
  }

  return (
    <Modal
      open={open}
      title={`Open Workspace — ${project.name}`}
      description="Chọn nhóm tài nguyên muốn mở đồng thời. Lỗi ở một tài nguyên sẽ không ngăn các tài nguyên còn lại tiếp tục mở."
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}

        {result && (
          <div
            data-testid="workspace-batch-result"
            className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/60"
          >
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                Đã mở thành công {result.succeeded.length}/{result.total} mục
                {result.failed.length > 0 ? ` (${result.failed.length} mục lỗi)` : ''}
              </span>
            </div>

            {result.failed.length > 0 && (
              <ul className="space-y-1 border-t border-slate-200 pt-2 dark:border-slate-800">
                {result.failed.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-start gap-1.5 text-red-700 dark:text-red-300"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      <strong>{f.name}:</strong> {f.message}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {project.rootPath && (
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/50 px-3.5 py-2.5 text-xs dark:border-blue-900/60 dark:bg-blue-950/30">
            <span className="flex min-w-0 items-center gap-2.5">
              <input
                type="checkbox"
                checked={includeRootFolder}
                onChange={(e) => setIncludeRootFolder(e.target.checked)}
                className="rounded border-blue-300 text-blue-600"
              />
              <FolderOpen className="h-4 w-4 shrink-0 text-blue-600" />
              <span className="min-w-0">
                <strong className="block text-slate-900 dark:text-slate-100">
                  Mở kèm Thư mục gốc (Root Folder)
                </strong>
                <span className="block truncate font-mono text-[11px] text-slate-500">
                  {project.rootPath}
                </span>
              </span>
            </span>
          </label>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Tài nguyên của dự án ({selectedIds.length}/{resources.length})
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Chọn tất cả
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="text-slate-500 hover:underline"
              >
                Bỏ chọn
              </button>
            </div>
          </div>

          {resources.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Dự án này chưa có tài nguyên liên kết nào.
            </p>
          ) : (
            <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-800">
              {resources.map((resource) => {
                const checked = selectedIds.includes(resource.id);
                return (
                  <label
                    key={resource.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleResource(resource.id)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                          <span className="truncate">{resource.name}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {RESOURCE_TYPE_LABELS[resource.type]}
                          </span>
                        </span>
                        <span className="block truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {resource.target}
                        </span>
                      </span>
                    </span>
                    <AvailabilityBadge availability={resource.availability} />
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={saveSelection}
            onChange={(e) => setSaveSelection(e.target.checked)}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>Ghi nhớ danh sách tài nguyên đã chọn cho lần mở Workspace sau</span>
        </label>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={launching}
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={launching || totalSelected === 0}
            onClick={handleLaunch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Layers className="h-4 w-4" />
            <span>
              {launching
                ? 'Đang mở...'
                : `Mở ${totalSelected} mục đã chọn`}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
