import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Code2,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  Plus,
  Terminal,
  Trash2,
} from 'lucide-react';
import { Modal } from '@renderer/components/ui/Modal';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { useI18n } from '@renderer/lib/i18n';
import type { ExternalApp, Project, Resource } from '@shared/types';

const LAST_USED_APP_KEY = 'project_hub_last_external_app_id';
const PROJECT_APP_KEY_PREFIX = 'project_hub_project_app_';

export function readPreferredExternalAppId(projectId?: string | null): string | null {
  try {
    if (projectId) {
      const perProject = window.localStorage.getItem(
        `${PROJECT_APP_KEY_PREFIX}${projectId}`,
      );
      if (perProject) return perProject;
    }
    return window.localStorage.getItem(LAST_USED_APP_KEY);
  } catch {
    return null;
  }
}

export function savePreferredExternalAppId(
  appId: string,
  projectId?: string | null,
): void {
  try {
    window.localStorage.setItem(LAST_USED_APP_KEY, appId);
    if (projectId) {
      window.localStorage.setItem(`${PROJECT_APP_KEY_PREFIX}${projectId}`, appId);
    }
  } catch {
    // Ignore storage failure
  }
}

export function resolvePreferredExternalApp(
  apps: ExternalApp[],
  projectId?: string | null,
  requireFolderSupport = true,
): ExternalApp | null {
  const eligible = apps.filter(
    (a) => a.available && (!requireFolderSupport || a.supportsFolder),
  );
  if (eligible.length === 0) return null;

  const preferredId = readPreferredExternalAppId(projectId);
  if (preferredId) {
    const match = eligible.find((a) => a.id === preferredId);
    if (match) return match;
  }

  return eligible.find((a) => a.category === 'IDE') ?? eligible[0];
}

export function ExternalAppLogo({
  app,
  size = 'md',
}: {
  app: ExternalApp | null;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  if (app?.iconDataUrl) {
    return (
      <img
        src={app.iconDataUrl}
        alt=""
        draggable={false}
        className={`${dim} shrink-0 object-contain`}
      />
    );
  }

  if (!app) {
    return <AppWindow className={`${dim} shrink-0`} />;
  }

  switch (app.category) {
    case 'IDE':
      return <Code2 className={`${dim} shrink-0 text-blue-600 dark:text-cozy-sage`} />;
    case 'EDITOR':
      return <FileCode2 className={`${dim} shrink-0 text-amber-700 dark:text-cozy-gold`} />;
    case 'TERMINAL':
      return <Terminal className={`${dim} shrink-0 text-cozy-forest dark:text-cozy-cream`} />;
    case 'TOOL':
      return <AppWindow className={`${dim} shrink-0 text-amber-700 dark:text-cozy-gold`} />;
  }
}

interface TargetOption {
  key: string;
  kind: 'folder' | 'file';
  label: string;
  path: string;
  projectId?: string;
  resourceId?: string;
}

interface OpenWithAppModalProps {
  open: boolean;
  project?: Project | null;
  resources: Resource[];
  initialResourceId?: string | null;
  onAppsChanged?: (apps: ExternalApp[]) => void;
  onAppUsed?: (app: ExternalApp) => void;
  onClose: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function OpenWithAppModal({
  open,
  project = null,
  resources,
  initialResourceId = null,
  onAppsChanged,
  onAppUsed,
  onClose,
  onNotify,
}: OpenWithAppModalProps) {
  const { language } = useI18n();
  const isEn = language === 'en';

  const [apps, setApps] = useState<ExternalApp[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [launchingAppId, setLaunchingAppId] = useState<string | null>(null);
  const [lastUsedAppId, setLastUsedAppId] = useState<string | null>(() =>
    readPreferredExternalAppId(project?.id),
  );

  const [selectedTargetKey, setSelectedTargetKey] = useState<string>('');

  // Custom app form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customExePath, setCustomExePath] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [deletingAppId, setDeletingAppId] = useState<string | null>(null);

  const targetOptions = useMemo<TargetOption[]>(() => {
    const opts: TargetOption[] = [];
    if (project?.rootPath) {
      opts.push({
        key: `project:${project.id}`,
        kind: 'folder',
        label: isEn
          ? `Project Root Folder (${project.name})`
          : `Thư mục gốc dự án (${project.name})`,
        path: project.rootPath,
        projectId: project.id,
      });
    }

    for (const r of resources) {
      if (r.type === 'URL') continue;
      const isFolder = r.type === 'FOLDER' || r.type === 'GIT_LOCAL';
      opts.push({
        key: `resource:${r.id}`,
        kind: isFolder ? 'folder' : 'file',
        label: r.name,
        path: r.resolvedTarget ?? r.target,
        resourceId: r.id,
      });
    }
    return opts;
  }, [project, resources, isEn]);

  const loadApps = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = unwrapResult(await dataClient.externalApps.list());
      setApps(list);
      onAppsChanged?.(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not load available apps'
            : 'Không thể tải danh sách ứng dụng trên máy',
      );
    } finally {
      setLoading(false);
    }
  }, [isEn, onAppsChanged]);

  useEffect(() => {
    if (!open) return;
    setShowAddForm(false);
    setAddError(null);
    setCustomName('');
    setCustomExePath('');
    setLastUsedAppId(readPreferredExternalAppId(project?.id));

    if (initialResourceId) {
      setSelectedTargetKey(`resource:${initialResourceId}`);
    } else if (targetOptions.length > 0) {
      setSelectedTargetKey(targetOptions[0].key);
    } else {
      setSelectedTargetKey('');
    }

    void loadApps();
  }, [open, initialResourceId, targetOptions, loadApps]);

  const selectedTarget = useMemo(
    () =>
      targetOptions.find((t) => t.key === selectedTargetKey) ??
      targetOptions[0] ??
      null,
    [targetOptions, selectedTargetKey],
  );

  const sortedApps = useMemo(() => {
    return [...apps].sort((a, b) => {
      if (a.id === lastUsedAppId && b.id !== lastUsedAppId) return -1;
      if (b.id === lastUsedAppId && a.id !== lastUsedAppId) return 1;
      if (a.source !== b.source) return a.source === 'CUSTOM' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }, [apps, lastUsedAppId]);

  async function handleLaunch(app: ExternalApp) {
    if (!selectedTarget) return;
    setLaunchingAppId(app.id);
    setError(null);
    try {
      const res = unwrapResult(
        await dataClient.externalApps.open({
          appId: app.id,
          projectId: selectedTarget.projectId,
          resourceId: selectedTarget.resourceId,
        }),
      );
      savePreferredExternalAppId(app.id, project?.id);
      setLastUsedAppId(app.id);
      onAppUsed?.(app);
      onNotify(
        'success',
        isEn
          ? `Opened "${res.targetLabel}" with ${res.appName}`
          : `Đã mở "${res.targetLabel}" bằng ${res.appName}`,
      );
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not launch selected application'
            : 'Không thể mở bằng ứng dụng đã chọn';
      setError(msg);
      onNotify('error', msg);
    } finally {
      setLaunchingAppId(null);
    }
  }

  async function handlePickExe() {
    setAddError(null);
    const res = await dataClient.externalApps.pickExecutable();
    if (!res.ok) {
      setAddError(res.error.message);
      return;
    }
    if (res.data.canceled || !res.data.path) return;
    setCustomExePath(res.data.path);
    if (!customName.trim() && res.data.suggestedName) {
      setCustomName(res.data.suggestedName);
    }
  }

  async function handleAddCustomApp(event: FormEvent) {
    event.preventDefault();
    setAddError(null);
    setAddingCustom(true);
    try {
      const created = unwrapResult(
        await dataClient.externalApps.create({
          name: customName.trim(),
          executablePath: customExePath.trim(),
          supportsFolder: true,
          supportsFile: true,
        }),
      );
      setCustomName('');
      setCustomExePath('');
      setShowAddForm(false);
      await loadApps();
      onNotify(
        'success',
        isEn
          ? `Added "${created.name}" to your app list`
          : `Đã thêm ứng dụng "${created.name}" vào danh sách`,
      );
    } catch (err) {
      setAddError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not save application'
            : 'Không thể lưu ứng dụng tùy chọn',
      );
    } finally {
      setAddingCustom(false);
    }
  }

  async function handleDeleteCustomApp(app: ExternalApp) {
    setDeletingAppId(app.id);
    try {
      unwrapResult(await dataClient.externalApps.delete(app.id));
      await loadApps();
      onNotify(
        'info',
        isEn
          ? `Removed "${app.name}" from list`
          : `Đã gỡ "${app.name}" khỏi danh sách ứng dụng`,
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể gỡ ứng dụng',
      );
    } finally {
      setDeletingAppId(null);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEn ? 'Open with Application' : 'Mở bằng ứng dụng'}
      description={
        isEn
          ? 'Choose a folder or file in this project and open it directly in your preferred IDE, editor, or tool.'
          : 'Chọn thư mục hoặc tệp tin của dự án để mở trực tiếp bằng IDE, trình soạn thảo hoặc ứng dụng trên máy.'
      }
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4" data-testid="open-with-app-modal">
        {/* Target selector */}
        <div className="space-y-2 rounded-sm border border-cozy-sand bg-cozy-cream/65 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <label
            htmlFor="open-with-target-select"
            className="block text-xs font-semibold text-cozy-forest dark:text-cozy-cream"
          >
            {isEn ? 'Folder / file to open' : 'Thư mục / tệp tin sẽ mở'}
          </label>

          {targetOptions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'This project has no root folder or local files/folders yet.'
                : 'Dự án này chưa có thư mục gốc hoặc tài nguyên cục bộ nào.'}
            </p>
          ) : (
            <>
              <select
                id="open-with-target-select"
                aria-label={isEn ? 'Target to open' : 'Chọn mục tiêu sẽ mở'}
                value={selectedTarget?.key ?? ''}
                onChange={(e) => setSelectedTargetKey(e.target.value)}
                className="h-9 w-full rounded-sm border border-cozy-sand bg-white px-3 text-xs font-medium text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-cozy-cream"
              >
                {targetOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.kind === 'folder' ? '[Thư mục] ' : '[Tệp] '}
                    {opt.label}
                  </option>
                ))}
              </select>

              {selectedTarget && (
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedTarget.kind === 'folder' ? (
                    <Folder className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-cozy-gold" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-cozy-sage" />
                  )}
                  <code
                    title={selectedTarget.path}
                    className="truncate font-mono text-[11px] text-slate-600 dark:text-slate-300"
                  >
                    {selectedTarget.path}
                  </code>
                </div>
              )}
            </>
          )}
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* App list */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              {isEn
                ? `Available applications (${sortedApps.length})`
                : `Ứng dụng khả dụng (${sortedApps.length})`}
            </h3>

            <button
              type="button"
              data-testid="toggle-add-custom-app-btn"
              onClick={() => {
                setShowAddForm((v) => !v);
                setAddError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-sm border border-cozy-sand bg-cozy-cream/70 px-2.5 py-1 text-xs font-semibold text-cozy-forest transition-colors hover:border-cozy-sage hover:bg-cozy-sage/15 dark:border-slate-700 dark:bg-slate-800 dark:text-cozy-cream dark:hover:border-cozy-sage"
            >
              <Plus className="h-3.5 w-3.5 text-blue-600 dark:text-cozy-sage" />
              <span>{isEn ? 'Add custom .exe' : 'Thêm ứng dụng (.exe)'}</span>
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddCustomApp}
              data-testid="custom-app-form"
              className="space-y-3 rounded-sm border border-cozy-sage/50 bg-cozy-cream/55 p-3.5 dark:border-cozy-sage/40 dark:bg-slate-950/65"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="custom-app-name"
                    className="mb-1 block text-xs font-medium text-cozy-forest dark:text-cozy-cream"
                  >
                    {isEn ? 'Application Name' : 'Tên ứng dụng'} *
                  </label>
                  <input
                    id="custom-app-name"
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={
                      isEn ? 'e.g. Godot, Photoshop, Zed...' : 'Ví dụ: Godot, Zed, Cursor...'
                    }
                    className="h-9 w-full rounded-sm border border-cozy-sand bg-white px-2.5 text-xs text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-cozy-cream"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-app-exe"
                    className="mb-1 block text-xs font-medium text-cozy-forest dark:text-cozy-cream"
                  >
                    {isEn ? 'Executable (.exe)' : 'Đường dẫn file .exe'} *
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      id="custom-app-exe"
                      type="text"
                      required
                      value={customExePath}
                      onChange={(e) => setCustomExePath(e.target.value)}
                      placeholder="C:\Program Files\...\app.exe"
                      className="h-9 min-w-0 flex-1 rounded-sm border border-cozy-sand bg-white px-2.5 font-mono text-xs text-cozy-forest dark:border-slate-700 dark:bg-slate-900 dark:text-cozy-cream"
                    />
                    <button
                      type="button"
                      onClick={() => void handlePickExe()}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-sm border border-cozy-sand bg-white px-2.5 text-xs font-medium text-cozy-forest hover:bg-cozy-cream dark:border-slate-700 dark:bg-slate-900 dark:text-cozy-cream dark:hover:bg-slate-800"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      <span>{isEn ? 'Browse' : 'Chọn'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {addError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {addError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-sm border border-cozy-sand px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {isEn ? 'Cancel' : 'Hủy'}
                </button>
                <button
                  type="submit"
                  disabled={addingCustom}
                  data-testid="save-custom-app-btn"
                  className="rounded-sm bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {addingCustom
                    ? isEn
                      ? 'Saving...'
                      : 'Đang lưu...'
                    : isEn
                      ? 'Save App'
                      : 'Lưu ứng dụng'}
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-sm border border-cozy-sand bg-cozy-cream/50 dark:border-slate-800 dark:bg-slate-800/50"
                />
              ))}
            </div>
          ) : sortedApps.length === 0 ? (
            <div className="rounded-sm border border-dashed border-cozy-sand px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              {isEn
                ? 'No applications detected yet. Click "Add custom .exe" above to add your favorite editor or IDE.'
                : 'Chưa nhận diện được ứng dụng nào. Nhấn "Thêm ứng dụng (.exe)" ở trên để chọn app bạn muốn dùng.'}
            </div>
          ) : (
            <div className="grid max-h-[340px] grid-cols-1 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-2">
              {sortedApps.map((app) => {
                const incompatibleFolder =
                  selectedTarget?.kind === 'folder' && !app.supportsFolder;
                const disabled =
                  !selectedTarget ||
                  !app.available ||
                  incompatibleFolder ||
                  launchingAppId !== null;
                const isLastUsed = app.id === lastUsedAppId;

                return (
                  <div
                    key={app.id}
                    data-testid={`external-app-card-${app.id}`}
                    className={`flex items-center justify-between gap-2 rounded-sm border p-3 transition-colors ${
                      disabled
                        ? 'border-cozy-sand/60 bg-cozy-cream/30 opacity-60 dark:border-slate-800 dark:bg-slate-950/30'
                        : 'border-cozy-sand/90 bg-white hover:border-cozy-sage hover:bg-cozy-cream/55 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-cozy-sage/70 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => void handleLaunch(app)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left disabled:cursor-not-allowed"
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-cozy-sand/80 bg-cozy-cream/70 dark:border-slate-700 dark:bg-slate-950">
                        <ExternalAppLogo app={app} size="md" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-cozy-forest dark:text-cozy-cream">
                            {app.name}
                          </span>
                          {isLastUsed && (
                            <span className="rounded-sm border border-cozy-gold/45 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-cozy-gold/35 dark:bg-cozy-gold/15 dark:text-cozy-gold">
                              {isEn ? 'Recent' : 'Gần đây'}
                            </span>
                          )}
                          {app.source === 'CUSTOM' && (
                            <span className="rounded-sm border border-cozy-sage/40 bg-cozy-sage/12 px-1.5 py-0.5 text-[10px] font-medium text-cozy-forest dark:text-cozy-sage">
                              {isEn ? 'Custom' : 'Tùy chọn'}
                            </span>
                          )}
                        </div>
                        <p
                          title={app.executablePath}
                          className="mt-0.5 truncate font-mono text-[10.5px] text-slate-500 dark:text-slate-400"
                        >
                          {launchingAppId === app.id
                            ? isEn
                              ? 'Opening...'
                              : 'Đang mở...'
                            : !app.available
                              ? isEn
                                ? 'Executable not found'
                                : 'Không tìm thấy file .exe'
                              : incompatibleFolder
                                ? isEn
                                  ? 'Files only'
                                  : 'Chỉ hỗ trợ mở tệp'
                                : app.executablePath}
                        </p>
                      </div>
                    </button>

                    {app.source === 'CUSTOM' && (
                      <button
                        type="button"
                        disabled={deletingAppId === app.id}
                        onClick={() => void handleDeleteCustomApp(app)}
                        title={isEn ? 'Remove app' : 'Gỡ khỏi danh sách'}
                        aria-label={`Gỡ ứng dụng ${app.name}`}
                        className="shrink-0 rounded-sm p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
