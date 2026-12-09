import { useEffect, useState, type FormEvent } from 'react';
import { FolderSearch } from 'lucide-react';
import { MarkdownEditor } from '@renderer/components/ui/MarkdownEditor';
import { Modal } from '@renderer/components/ui/Modal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { getProjectStatusLabel, useI18n } from '@renderer/lib/i18n';
import { PROJECT_COLORS } from '@shared/constants';
import { PROJECT_STATUSES, type Project, type ProjectStatus } from '@shared/types';

interface ProjectFormModalProps {
  open: boolean;
  editingProject: Project | null;
  onClose: () => void;
  onSaved: (project: Project) => void;
}

export function ProjectFormModal({
  open,
  editingProject,
  onClose,
  onSaved,
}: ProjectFormModalProps) {
  const { t, language } = useI18n();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('PLANNED');
  const [rootPath, setRootPath] = useState('');
  const [color, setColor] = useState<string>(PROJECT_COLORS[0]);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingProject) {
      setName(editingProject.name);
      setDescription(editingProject.description ?? '');
      setStatus(editingProject.status);
      setRootPath(editingProject.rootPath ?? '');
      setColor(editingProject.color ?? PROJECT_COLORS[0]);
      setStartDate(editingProject.startDate ?? '');
      setDueDate(editingProject.dueDate ?? '');
      setIsPinned(editingProject.isPinned);
    } else {
      setName('');
      setDescription('');
      setStatus('IN_PROGRESS');
      setRootPath('');
      setColor(PROJECT_COLORS[0]);
      setStartDate('');
      setDueDate('');
      setIsPinned(false);
    }
    setError(null);
  }, [open, editingProject]);

  async function handlePickRootFolder() {
    try {
      const result = unwrapResult(
        await dataClient.resources.pick({
          mode: 'folder',
          defaultPath: rootPath || undefined,
        }),
      );
      if (!result.canceled && result.path) {
        setRootPath(result.path);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể mở hộp thoại chọn thư mục');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() === '' ? null : description,
        status,
        rootPath: rootPath.trim() || null,
        color,
        isPinned,
        startDate: startDate || null,
        dueDate: dueDate || null,
      };

      const saved = editingProject
        ? unwrapResult(
            await dataClient.projects.update({
              id: editingProject.id,
              ...payload,
            }),
          )
        : unwrapResult(await dataClient.projects.create(payload));

      onSaved(saved);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu dự án');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={
        editingProject
          ? language === 'en'
            ? 'Edit Project'
            : 'Chỉnh sửa dự án'
          : language === 'en'
            ? 'Create New Project'
            : 'Tạo dự án mới'
      }
      description={
        language === 'en'
          ? 'Link a local root folder to open in File Explorer anytime.'
          : 'Gắn thư mục gốc trên máy tính để mở nhanh trong trình quản lý tệp bất cứ lúc nào.'
      }
      onClose={onClose}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="project-name"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Tên dự án <span className="text-red-500">*</span>
          </label>
          <input
            id="project-name"
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Finance App, Game Project, Đồ án..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <MarkdownEditor
          id="project-description"
          label={t('projectDescriptionHeading')}
          value={description}
          onChange={setDescription}
          minHeightClass="min-h-[180px]"
          placeholder={
            language === 'en'
              ? 'Goals, scope, or paste a Markdown document...'
              : 'Mục tiêu, phạm vi hoặc dán nội dung tệp Markdown về dự án...'
          }
          writeLabel={t('mdWrite')}
          splitLabel={t('mdSplit')}
          previewLabel={t('mdPreview')}
          markdownHint={t('mdHint')}
          emptyPreviewText={t('mdEmptyPreview')}
        />

        <div>
          <label
            htmlFor="project-root-path"
            className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {t('rootFolderLabel')}
          </label>
          <div className="flex gap-2">
            <input
              id="project-root-path"
              type="text"
              value={rootPath}
              onChange={(e) => setRootPath(e.target.value)}
              placeholder="Ví dụ: C:\Projects\finance-app"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handlePickRootFolder}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FolderSearch className="h-4 w-4" />
              <span>Chọn thư mục</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="project-status"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Trạng thái
            </label>
            <select
              id="project-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {getProjectStatusLabel(s, language)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="project-start-date"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Ngày bắt đầu
            </label>
            <input
              id="project-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="project-due-date"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Hạn hoàn thành
            </label>
            <input
              id="project-due-date"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Màu nhận diện:
            </span>
            <div className="flex gap-1.5">
              {PROJECT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Chọn màu ${hex}`}
                  className={`h-6 w-6 rounded-full transition ${
                    color === hex
                      ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span>Ghim lên sidebar</span>
          </label>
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
              : editingProject
                ? 'Lưu thay đổi'
                : 'Tạo dự án'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
