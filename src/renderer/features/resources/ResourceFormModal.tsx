import { useEffect, useState, type FormEvent } from 'react';
import { FileSearch, FolderSearch } from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { extractBaseName, RESOURCE_TYPE_LABELS } from '@renderer/lib/format';
import { RESOURCE_TYPES, type Project, type Resource, type ResourceType } from '@shared/types';

interface ResourceFormModalProps {
  open: boolean;
  defaultProjectId?: string;
  defaultRootPath?: string | null;
  projects?: Project[];
  editingResource: Resource | null;
  relinkMode?: boolean;
  onClose: () => void;
  onSaved: (resource: Resource) => void;
}

export function ResourceFormModal({
  open,
  defaultProjectId,
  defaultRootPath,
  projects = [],
  editingResource,
  relinkMode = false,
  onClose,
  onSaved,
}: ResourceFormModalProps) {
  const [projectId, setProjectId] = useState(defaultProjectId ?? '');
  const [name, setName] = useState('');
  const [type, setType] = useState<ResourceType>('FOLDER');
  const [target, setTarget] = useState('');
  const [description, setDescription] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isRelative, setIsRelative] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingResource) {
      setProjectId(editingResource.projectId);
      setName(editingResource.name);
      setType(editingResource.type);
      setTarget(editingResource.target);
      setDescription(editingResource.description ?? '');
      setIsPinned(editingResource.isPinned);
      setIsRelative(Boolean(editingResource.isRelative));
    } else {
      setProjectId(defaultProjectId ?? projects[0]?.id ?? '');
      setName('');
      setType('FOLDER');
      setTarget('');
      setDescription('');
      setIsPinned(false);
      setIsRelative(false);
    }
    setError(null);
  }, [open, editingResource, defaultProjectId, projects]);

  const isFolderLike = type === 'FOLDER' || type === 'GIT_LOCAL';
  const isUrl = type === 'URL';
  const effectiveRootPath =
    defaultRootPath ?? projects.find((p) => p.id === projectId)?.rootPath ?? null;

  async function handlePick() {
    if (isUrl) return;
    try {
      const result = unwrapResult(
        await dataClient.resources.pick({
          mode: isFolderLike ? 'folder' : 'file',
          defaultPath: target || defaultRootPath || undefined,
        }),
      );
      if (!result.canceled && result.path) {
        setTarget(result.path);
        if (!name.trim()) {
          setName(extractBaseName(result.path));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể mở hộp thoại chọn đường dẫn');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const saved = editingResource
        ? unwrapResult(
            await dataClient.resources.update({
              id: editingResource.id,
              name: name.trim(),
              type,
              target: target.trim(),
              description: description.trim() || null,
              isPinned,
              isRelative: isUrl ? false : isRelative,
            }),
          )
        : unwrapResult(
            await dataClient.resources.create({
              projectId,
              name: name.trim(),
              type,
              target: target.trim(),
              description: description.trim() || null,
              isPinned,
              isRelative: isUrl ? false : isRelative,
            }),
          );

      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu tài nguyên');
    } finally {
      setSaving(false);
    }
  }

  const title = relinkMode
    ? 'Liên kết lại đường dẫn (Relink)'
    : editingResource
      ? 'Chỉnh sửa tài nguyên'
      : 'Thêm tài nguyên mới';

  return (
    <Modal
      open={open}
      title={title}
      description={
        relinkMode
          ? 'Chọn lại vị trí mới của thư mục hoặc tệp tin trên máy tính. Đường dẫn cũ sẽ được cập nhật.'
          : 'Tài nguyên chỉ lưu tham chiếu đường dẫn hoặc URL — ứng dụng không sao chép hay xóa file gốc.'
      }
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}

        {!editingResource && !defaultProjectId && projects.length > 0 && (
          <div>
            <label
              htmlFor="resource-project"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Thuộc dự án <span className="text-red-500">*</span>
            </label>
            <select
              id="resource-project"
              required
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-1">
            <label
              htmlFor="resource-type"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Loại tài nguyên
            </label>
            <select
              id="resource-type"
              value={type}
              onChange={(e) => setType(e.target.value as ResourceType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {RESOURCE_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2">
            <label
              htmlFor="resource-name"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Tên hiển thị <span className="text-red-500">*</span>
            </label>
            <input
              id="resource-name"
              type="text"
              required
              autoFocus={!relinkMode}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Frontend Folder, Technical Design, GitHub Repo..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="resource-target"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {isUrl ? 'URL (http:// hoặc https://)' : 'Đường dẫn cục bộ'}{' '}
            <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-2">
            <input
              id="resource-target"
              type="text"
              required
              autoFocus={relinkMode}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={
                isUrl
                  ? 'https://github.com/...'
                  : isFolderLike
                    ? 'C:\\Projects\\finance-app\\frontend'
                    : 'C:\\Projects\\finance-app\\docs\\DESIGN.md'
              }
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {!isUrl && (
              <button
                type="button"
                onClick={handlePick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {isFolderLike ? (
                  <>
                    <FolderSearch className="h-4 w-4" />
                    <span>Chọn thư mục</span>
                  </>
                ) : (
                  <>
                    <FileSearch className="h-4 w-4" />
                    <span>Chọn tệp</span>
                  </>
                )}
              </button>
            )}
          </div>
          {!isUrl && (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Bảo mật: Các tệp thực thi nguy hiểm (.exe, .bat, .ps1, .vbs, .lnk...) bị chặn mở trực tiếp.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="resource-description"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Ghi chú
          </label>
          <input
            id="resource-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ghi chú tùy chọn cho tài nguyên này..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="space-y-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span>Ghim tài nguyên thường dùng lên đầu danh sách</span>
          </label>

          {!isUrl && effectiveRootPath && (
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isRelative}
                onChange={(e) => setIsRelative(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <span>
                <strong className="block font-medium">
                  Lưu dạng đường dẫn tương đối theo Root Folder (Relative Path)
                </strong>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Khi di chuyển thư mục gốc dự án, tài nguyên vẫn tự mở đúng mà không cần relink.
                </span>
              </span>
            </label>
          )}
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
              : relinkMode
                ? 'Cập nhật đường dẫn'
                : editingResource
                  ? 'Lưu thay đổi'
                  : 'Thêm tài nguyên'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
