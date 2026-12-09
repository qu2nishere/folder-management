import {
  Archive,
  FolderKanban,
  FolderOpen,
  LayoutGrid,
  List,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ProgressBar,
  ProjectStatusBadge,
} from '@renderer/components/ui/StatusBadge';
import { getProjectStatusLabel, useI18n } from '@renderer/lib/i18n';
import { PROJECT_STATUSES, type Project, type ProjectStatus } from '@shared/types';

interface ProjectListViewProps {
  projects: Project[];
  loading: boolean;
  error: string | null;
  viewMode: 'grid' | 'list';
  statusFilter: ProjectStatus | 'ALL';
  includeArchived: boolean;
  sortBy: 'updatedAt' | 'name' | 'dueDate' | 'createdAt';
  onViewModeChange: (mode: 'grid' | 'list') => void;
  onStatusFilterChange: (status: ProjectStatus | 'ALL') => void;
  onIncludeArchivedChange: (include: boolean) => void;
  onSortByChange: (sortBy: 'updatedAt' | 'name' | 'dueDate' | 'createdAt') => void;
  onCreateProject: () => void;
  onOpenProject: (project: Project) => void;
  onEditProject: (project: Project) => void;
  onTogglePin: (project: Project) => void;
  onArchiveProject: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
  onOpenRootFolder: (project: Project) => void;
  onRetry: () => void;
}

export function ProjectListView({
  projects,
  loading,
  error,
  viewMode,
  statusFilter,
  includeArchived,
  sortBy,
  onViewModeChange,
  onStatusFilterChange,
  onIncludeArchivedChange,
  onSortByChange,
  onCreateProject,
  onOpenProject,
  onEditProject,
  onTogglePin,
  onArchiveProject,
  onDeleteProject,
  onOpenRootFolder,
  onRetry,
}: ProjectListViewProps) {
  const { t, language } = useI18n();
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-cozy-forest dark:text-cozy-cream">
            {t('projectsHeading')}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {t('projectsSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc trạng thái dự án"
            value={statusFilter}
            onChange={(e) =>
              onStatusFilterChange(e.target.value as ProjectStatus | 'ALL')
            }
            className="h-9 rounded-xl border border-cozy-sand/90 bg-white px-3 text-xs font-medium text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">Tất cả trạng thái</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {getProjectStatusLabel(s, language)}
              </option>
            ))}
          </select>

          <select
            aria-label="Sắp xếp dự án"
            value={sortBy}
            onChange={(e) =>
              onSortByChange(
                e.target.value as 'updatedAt' | 'name' | 'dueDate' | 'createdAt',
              )
            }
            className="h-9 rounded-xl border border-cozy-sand/90 bg-white px-3 text-xs font-medium text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="updatedAt">Cập nhật gần nhất</option>
            <option value="name">Theo tên (A–Z)</option>
            <option value="dueDate">Theo hạn hoàn thành</option>
            <option value="createdAt">Ngày tạo mới nhất</option>
          </select>

          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-cozy-sand/90 bg-white px-3 text-xs font-medium text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => onIncludeArchivedChange(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            <span>Hiện đã lưu trữ</span>
          </label>

          <div className="inline-flex h-9 items-center rounded-xl border border-cozy-sand/90 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              aria-label="Xem dạng lưới"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'grid'
                  ? 'bg-cozy-sage/18 text-cozy-forest dark:bg-cozy-sage/22 dark:text-cozy-cream'
                  : 'text-slate-400 hover:text-cozy-forest dark:hover:text-cozy-cream'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              aria-label="Xem dạng danh sách"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-cozy-sage/18 text-cozy-forest dark:bg-cozy-sage/22 dark:text-cozy-cream'
                  : 'text-slate-400 hover:text-cozy-forest dark:hover:text-cozy-cream'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-3 rounded-sm bg-blue-50 p-3 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <FolderKanban className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Chưa có dự án nào phù hợp
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Tạo dự án đầu tiên, gắn Root Folder và liên kết các thư mục/tệp/URL bạn làm việc hằng ngày.
          </p>
          <button
            type="button"
            onClick={onCreateProject}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Tạo dự án mới</span>
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <article
              key={project.id}
              data-testid={`project-card-${project.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-cozy-sand/90 bg-white p-5 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-cozy-sage hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-cozy-sage/70"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project)}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: project.color ?? '#2563eb' }}
                    />
                    <h3 className="text-base font-semibold text-slate-900 group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
                      {project.name}
                    </h3>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTogglePin(project)}
                    title={project.isPinned ? 'Bỏ ghim' : 'Ghim dự án'}
                    className={`rounded-lg p-1.5 transition ${
                      project.isPinned
                        ? 'text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/60'
                        : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800'
                    }`}
                  >
                    {project.isPinned ? (
                      <Pin className="h-4 w-4" />
                    ) : (
                      <PinOff className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <ProjectStatusBadge status={project.status} />
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {project.resourceCount ?? 0} tài nguyên
                  </span>
                </div>

                {project.description && (
                  <p className="mt-3 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {project.description}
                  </p>
                )}

                {project.rootPath && (
                  <p
                    title={project.rootPath}
                    className="mt-3 truncate rounded-md bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-400"
                  >
                    {project.rootPath}
                  </p>
                )}

                <div className="mt-3">
                  <ProgressBar progress={project.progress} />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-cozy-sand/70 pt-3.5 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenProject(project)}
                    className="rounded-xl border border-cozy-sand/90 bg-cozy-cream/70 px-3 py-1.5 text-xs font-semibold text-cozy-forest transition-colors hover:border-cozy-sage hover:bg-cozy-sage/15 dark:border-slate-700 dark:bg-slate-800/80 dark:text-cozy-cream dark:hover:bg-slate-800"
                  >
                    Chi tiết
                  </button>
                  {project.rootPath && (
                    <button
                      type="button"
                      onClick={() => onOpenRootFolder(project)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cozy-sand/90 bg-white px-2.5 py-1.5 text-xs font-medium text-cozy-forest transition-colors hover:bg-cozy-cream dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-amber-700 dark:text-cozy-gold" />
                      <span>Mở thư mục</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditProject(project)}
                    aria-label={`Sửa ${project.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {project.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      onClick={() => onArchiveProject(project)}
                      aria-label={`Lưu trữ ${project.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-600 dark:hover:bg-slate-800"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteProject(project)}
                    aria-label={`Xóa ${project.name}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Dự án</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
                <th className="px-4 py-3 font-medium">Tiến độ</th>
                <th className="px-4 py-3 font-medium">Root Folder</th>
                <th className="px-4 py-3 font-medium">Tài nguyên</th>
                <th className="px-4 py-3 text-right font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {projects.map((project) => (
                <tr
                  key={project.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="flex items-center gap-2.5 text-left font-medium text-slate-900 hover:text-blue-600 dark:text-slate-100"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: project.color ?? '#2563eb' }}
                      />
                      <span>{project.name}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <ProjectStatusBadge status={project.status} />
                  </td>
                  <td className="px-4 py-3">
                    <ProgressBar progress={project.progress} compact />
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">
                    {project.rootPath ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {project.resourceCount ?? 0}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {project.rootPath && (
                        <button
                          type="button"
                          onClick={() => onOpenRootFolder(project)}
                          title="Mở Root Folder"
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
                        >
                          <FolderOpen className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditProject(project)}
                        title="Chỉnh sửa"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project)}
                        title="Xóa dự án"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
