import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Copy,
  ExternalLink,
  FileText,
  Folder,
  FolderGit2,
  FolderOpen,
  FolderSymlink,
  Globe,
  Layers,
  Link2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import { GitStatusBadge } from '@renderer/components/ui/GitStatusBadge';
import { AvailabilityBadge } from '@renderer/components/ui/StatusBadge';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import {
  RESOURCE_AVAILABILITY_LABELS,
  RESOURCE_TYPE_LABELS,
} from '@renderer/lib/format';
import {
  RESOURCE_AVAILABILITIES,
  RESOURCE_TYPES,
  type ExternalApp,
  type GitRepoStatus,
  type Project,
  type Resource,
  type ResourceAvailability,
  type ResourceType,
} from '@shared/types';
import {
  ExternalAppLogo,
  OpenWithAppModal,
} from '@renderer/features/projects/OpenWithAppModal';
import { ResourceFormModal } from './ResourceFormModal';

interface ResourceListPanelProps {
  projectId?: string;
  projectRootPath?: string | null;
  projects?: Project[];
  resources: Resource[];
  loading: boolean;
  error: string | null;
  searchQuery?: string;
  preferredExternalApp?: ExternalApp | null;
  onOpenWithApp?: (resource: Resource) => void;
  onRefresh: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

function ResourceTypeIcon({ type }: { type: ResourceType }) {
  switch (type) {
    case 'FOLDER':
      return <Folder className="h-4 w-4 text-amber-500" />;
    case 'FILE':
      return <FileText className="h-4 w-4 text-blue-500" />;
    case 'WORKSPACE':
      return <Layers className="h-4 w-4 text-amber-600 dark:text-cozy-gold" />;
    case 'GIT_LOCAL':
      return <FolderGit2 className="h-4 w-4 text-orange-500" />;
    case 'URL':
      return <Globe className="h-4 w-4 text-emerald-500" />;
  }
}

export function ResourceListPanel({
  projectId,
  projectRootPath,
  projects = [],
  resources,
  loading,
  error,
  searchQuery = '',
  preferredExternalApp = null,
  onOpenWithApp,
  onRefresh,
  onNotify,
}: ResourceListPanelProps) {
  const [typeFilter, setTypeFilter] = useState<ResourceType | 'ALL'>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<
    ResourceAvailability | 'ALL'
  >('ALL');
  const [checkingAll, setCheckingAll] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<Resource | null>(null);
  const [relinkMode, setRelinkMode] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState<Resource | null>(null);
  const [unlinking, setUnlinking] = useState(false);
  const [convertingRelative, setConvertingRelative] = useState(false);
  const [localOpenWithResource, setLocalOpenWithResource] = useState<Resource | null>(
    null,
  );
  const [gitStatuses, setGitStatuses] = useState<Record<string, GitRepoStatus>>({});
  const [gitLoadingIds, setGitLoadingIds] = useState<Record<string, boolean>>({});

  const inspectGitResource = useCallback(async (resourceId: string) => {
    setGitLoadingIds((prev) => ({ ...prev, [resourceId]: true }));
    try {
      const res = await dataClient.git.getStatus({ resourceId });
      if (res.ok) {
        setGitStatuses((prev) => ({ ...prev, [resourceId]: res.data }));
      }
    } finally {
      setGitLoadingIds((prev) => ({ ...prev, [resourceId]: false }));
    }
  }, []);

  useEffect(() => {
    const gitResources = resources.filter((r) => r.type === 'GIT_LOCAL');
    for (const r of gitResources) {
      void inspectGitResource(r.id);
    }
  }, [resources, inspectGitResource]);

  const projectMap = useMemo(() => {
    const map = new Map<string, Project>();
    for (const p of projects) map.set(p.id, p);
    return map;
  }, [projects]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resources.filter((item) => {
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
      if (availabilityFilter !== 'ALL' && item.availability !== availabilityFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.target} ${item.description ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [resources, typeFilter, availabilityFilter, searchQuery]);

  async function handleOpen(resource: Resource) {
    const res = await dataClient.resources.open(resource.id);
    if (!res.ok) {
      onRefresh();
      onNotify('error', res.error.message);
      if (res.error.code === 'PATH_MISSING' || res.error.code === 'PATH_INACCESSIBLE') {
        setEditingResource(resource);
        setRelinkMode(true);
        setFormOpen(true);
      }
      return;
    }
    onRefresh();
    onNotify('success', `Đã mở "${resource.name}"`);
  }

  async function handleReveal(resource: Resource) {
    const res = await dataClient.resources.reveal(resource.id);
    if (!res.ok) {
      onRefresh();
      onNotify('error', res.error.message);
      return;
    }
    onNotify('info', `Đã hiển thị "${resource.name}" trong Explorer`);
  }

  async function handleCopyPath(resource: Resource) {
    try {
      await navigator.clipboard.writeText(resource.resolvedTarget ?? resource.target);
      onNotify('success', 'Đã sao chép đường dẫn vào clipboard');
    } catch {
      onNotify('error', 'Không thể sao chép đường dẫn');
    }
  }

  async function handleConvertAllToRelative() {
    if (!projectId) return;
    setConvertingRelative(true);
    try {
      const res = unwrapResult(
        await dataClient.resources.convertToRelative({ projectId }),
      );
      onRefresh();
      onNotify(
        'info',
        res.convertedCount > 0
          ? `Đã chuyển ${res.convertedCount} tài nguyên sang đường dẫn tương đối theo Root Folder`
          : 'Không có tài nguyên cục bộ nào trong Root Folder cần chuyển đổi',
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể chuyển sang đường dẫn tương đối',
      );
    } finally {
      setConvertingRelative(false);
    }
  }

  async function handleTogglePin(resource: Resource) {
    try {
      unwrapResult(
        await dataClient.resources.update({
          id: resource.id,
          isPinned: !resource.isPinned,
        }),
      );
      onRefresh();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể cập nhật ghim');
    }
  }

  async function handleCheckAll() {
    if (resources.length === 0) return;
    setCheckingAll(true);
    try {
      if (projectId) {
        unwrapResult(await dataClient.resources.check({ projectId }));
      } else {
        for (const r of resources) {
          await dataClient.resources.check({ id: r.id });
        }
      }
      onRefresh();
      onNotify('info', 'Đã kiểm tra lại trạng thái toàn bộ đường dẫn');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Lỗi khi kiểm tra đường dẫn');
    } finally {
      setCheckingAll(false);
    }
  }

  async function handleConfirmUnlink() {
    if (!confirmUnlink) return;
    setUnlinking(true);
    try {
      unwrapResult(await dataClient.resources.delete(confirmUnlink.id));
      setConfirmUnlink(null);
      onRefresh();
      onNotify('success', 'Đã bỏ liên kết tài nguyên (file/folder gốc vẫn nguyên vẹn)');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể bỏ liên kết');
    } finally {
      setUnlinking(false);
    }
  }

  const canAddResource = Boolean(projectId || projects.length > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo loại tài nguyên"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as ResourceType | 'ALL')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">Tất cả loại</option>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {RESOURCE_TYPE_LABELS[t]}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc theo trạng thái tồn tại"
            value={availabilityFilter}
            onChange={(e) =>
              setAvailabilityFilter(e.target.value as ResourceAvailability | 'ALL')
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="ALL">Tất cả trạng thái</option>
            {RESOURCE_AVAILABILITIES.map((a) => (
              <option key={a} value={a}>
                {RESOURCE_AVAILABILITY_LABELS[a]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {projectId &&
            projectRootPath &&
            resources.some((r) => r.type !== 'URL' && !r.isRelative) && (
              <button
                type="button"
                disabled={convertingRelative}
                onClick={handleConvertAllToRelative}
                title="Chuyển các tài nguyên nằm trong Root Folder sang đường dẫn tương đối"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FolderSymlink className="h-3.5 w-3.5" />
                <span>Chuyển Relative Path</span>
              </button>
            )}

          <button
            type="button"
            disabled={checkingAll || resources.length === 0}
            onClick={handleCheckAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingAll ? 'animate-spin' : ''}`} />
            <span>Kiểm tra đường dẫn</span>
          </button>

          <button
            type="button"
            disabled={!canAddResource}
            onClick={() => {
              setEditingResource(null);
              setRelinkMode(false);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm tài nguyên</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : filteredResources.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Chưa có tài nguyên nào
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {canAddResource
              ? 'Liên kết thư mục mã nguồn, tài liệu thiết kế, workspace hoặc URL để mở nhanh chỉ với 1 click.'
              : 'Hãy tạo ít nhất một dự án trước khi thêm tài nguyên.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredResources.map((resource) => {
            const isBroken =
              resource.availability === 'MISSING' ||
              resource.availability === 'INACCESSIBLE';
            const parentProject = !projectId
              ? projectMap.get(resource.projectId)
              : undefined;

            return (
              <div
                key={resource.id}
                data-testid={`resource-item-${resource.id}`}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 transition dark:bg-slate-900 ${
                  isBroken
                    ? 'border-red-200 dark:border-red-900/70'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="mt-0.5 rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                    <ResourceTypeIcon type={resource.type} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {resource.name}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 uppercase dark:bg-slate-800 dark:text-slate-300">
                        {RESOURCE_TYPE_LABELS[resource.type]}
                      </span>
                      <AvailabilityBadge availability={resource.availability} />
                      {resource.isRelative && (
                        <span className="inline-flex items-center gap-1 rounded-sm border border-cozy-gold/45 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-cozy-gold/35 dark:bg-cozy-gold/15 dark:text-cozy-gold">
                          <FolderSymlink className="h-2.5 w-2.5" />
                          <span>Relative</span>
                        </span>
                      )}
                      {resource.type === 'GIT_LOCAL' && (
                        <GitStatusBadge
                          gitStatus={gitStatuses[resource.id] ?? null}
                          loading={Boolean(gitLoadingIds[resource.id])}
                          onRefresh={() => void inspectGitResource(resource.id)}
                        />
                      )}
                      {parentProject && (
                        <span className="rounded-sm bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                          {parentProject.name}
                        </span>
                      )}
                    </div>

                    <p
                      title={resource.resolvedTarget ?? resource.target}
                      className="mt-1 truncate font-mono text-xs text-slate-500 dark:text-slate-400"
                    >
                      {resource.isRelative ? `./${resource.target}` : resource.target}
                    </p>

                    {resource.description && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                        {resource.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isBroken && resource.type !== 'URL' && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingResource(resource);
                        setRelinkMode(true);
                        setFormOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Relink</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpen(resource)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Mở</span>
                  </button>

                  {resource.type !== 'URL' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenWithApp) {
                          onOpenWithApp(resource);
                        } else {
                          setLocalOpenWithResource(resource);
                        }
                      }}
                      title={
                        preferredExternalApp
                          ? `Mở bằng ứng dụng (${preferredExternalApp.name} / chọn app khác)`
                          : 'Mở bằng ứng dụng khác'
                      }
                      aria-label={`Mở ${resource.name} bằng ứng dụng`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cozy-gold/45 bg-amber-50/75 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 dark:border-cozy-gold/35 dark:bg-cozy-gold/15 dark:text-cozy-gold dark:hover:bg-cozy-gold/25"
                    >
                      <span>Mở bằng</span>
                      <ExternalAppLogo app={preferredExternalApp} size="sm" />
                    </button>
                  )}

                  {resource.type !== 'URL' && (
                    <button
                      type="button"
                      onClick={() => handleReveal(resource)}
                      title="Hiển thị trong File Explorer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>Explorer</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopyPath(resource)}
                    title="Sao chép đường dẫn"
                    aria-label={`Sao chép đường dẫn ${resource.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTogglePin(resource)}
                    title={resource.isPinned ? 'Bỏ ghim' : 'Ghim tài nguyên'}
                    className={`rounded-lg p-1.5 ${
                      resource.isPinned
                        ? 'text-blue-600 hover:bg-blue-50 dark:text-blue-400'
                        : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    {resource.isPinned ? (
                      <Pin className="h-3.5 w-3.5" />
                    ) : (
                      <PinOff className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingResource(resource);
                      setRelinkMode(false);
                      setFormOpen(true);
                    }}
                    title="Chỉnh sửa"
                    aria-label={`Sửa tài nguyên ${resource.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmUnlink(resource)}
                    title="Bỏ liên kết tài nguyên"
                    aria-label={`Bỏ liên kết ${resource.name}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ResourceFormModal
        open={formOpen}
        defaultProjectId={projectId}
        defaultRootPath={projectRootPath}
        projects={projects}
        editingResource={editingResource}
        relinkMode={relinkMode}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          onRefresh();
          onNotify(
            'success',
            relinkMode
              ? 'Đã liên kết lại đường dẫn thành công'
              : editingResource
                ? 'Đã cập nhật tài nguyên'
                : 'Đã thêm tài nguyên mới',
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmUnlink)}
        title="Bỏ liên kết tài nguyên?"
        message={`Bạn có chắc muốn bỏ liên kết "${confirmUnlink?.name ?? ''}" khỏi Project Hub?`}
        safetyNote="An toàn dữ liệu: Thao tác này chỉ xóa tham chiếu trong ứng dụng và tuyệt đối không xóa file hoặc thư mục gốc trên ổ đĩa của bạn."
        confirmLabel="Bỏ liên kết"
        destructive
        busy={unlinking}
        onConfirm={handleConfirmUnlink}
        onCancel={() => setConfirmUnlink(null)}
      />

      <OpenWithAppModal
        open={Boolean(localOpenWithResource)}
        project={
          localOpenWithResource
            ? (projectMap.get(localOpenWithResource.projectId) ?? null)
            : null
        }
        resources={localOpenWithResource ? [localOpenWithResource] : []}
        initialResourceId={localOpenWithResource?.id ?? null}
        onClose={() => setLocalOpenWithResource(null)}
        onNotify={onNotify}
      />
    </div>
  );
}
