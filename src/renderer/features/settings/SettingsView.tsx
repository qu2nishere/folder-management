import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FolderOpen,
  Globe,
  HardDrive,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  ShieldAlert,
  Sun,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '@renderer/components/ui/ConfirmDialog';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { formatLocalDateTime } from '@renderer/lib/format';
import { useI18n } from '@renderer/lib/i18n';
import {
  formatAcceleratorForDisplay,
  SHORTCUT_PRESETS,
} from '@shared/domain';
import type { AppLanguage, AppSettings, ThemePreference } from '@shared/types';

interface SettingsViewProps {
  theme: ThemePreference;
  language: AppLanguage;
  onThemeChange: (nextTheme: ThemePreference) => void;
  onLanguageChange: (nextLang: AppLanguage) => void;
  onRestored: () => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function SettingsView({
  theme,
  language,
  onThemeChange,
  onLanguageChange,
  onRestored,
  onNotify,
}: SettingsViewProps) {
  const { t } = useI18n();
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [shortcutInput, setShortcutInput] = useState('');
  const [shortcutEnabled, setShortcutEnabled] = useState(true);
  const [savingShortcut, setSavingShortcut] = useState(false);
  const [shortcutError, setShortcutError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = unwrapResult(await dataClient.settings.get());
      setSettings(data);
      setShortcutInput(data.globalShortcut);
      setShortcutEnabled(data.globalShortcutEnabled);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải cấu hình ứng dụng');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSelectTheme(next: ThemePreference) {
    try {
      const updated = unwrapResult(await dataClient.settings.update({ theme: next }));
      setSettings(updated);
      onThemeChange(updated.theme);
      onNotify(
        'success',
        language === 'en' ? 'Appearance preference saved' : 'Đã lưu cài đặt giao diện',
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể cập nhật giao diện',
      );
    }
  }

  async function handleSelectLanguage(next: AppLanguage) {
    try {
      const updated = unwrapResult(
        await dataClient.settings.update({ language: next }),
      );
      setSettings(updated);
      onLanguageChange(updated.language);
      onNotify(
        'success',
        next === 'en' ? 'Language switched to English' : 'Đã chuyển sang Tiếng Việt',
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể cập nhật ngôn ngữ',
      );
    }
  }

  async function handleOpenDataDir() {
    const res = await dataClient.settings.openDataDir();
    if (!res.ok) {
      onNotify('error', res.error.message);
      return;
    }
    onNotify('info', 'Đã mở thư mục dữ liệu trong File Explorer');
  }

  async function handleCopyPath(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', 'Đã sao chép đường dẫn vào clipboard');
    } catch {
      onNotify('error', 'Không thể sao chép đường dẫn');
    }
  }

  async function handleSaveShortcut(
    nextShortcut: string,
    nextEnabled: boolean,
  ) {
    setShortcutError(null);
    setSavingShortcut(true);
    try {
      const updated = unwrapResult(
        await dataClient.settings.update({
          globalShortcut: nextShortcut,
          globalShortcutEnabled: nextEnabled,
        }),
      );
      setSettings(updated);
      setShortcutInput(updated.globalShortcut);
      setShortcutEnabled(updated.globalShortcutEnabled);
      onNotify(
        'success',
        updated.globalShortcutEnabled
          ? `Đã kích hoạt phím tắt toàn cục ${formatAcceleratorForDisplay(updated.globalShortcut)}`
          : 'Đã tắt phím tắt toàn cục',
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể cập nhật phím tắt toàn cục';
      setShortcutError(message);
      onNotify('error', message);
    } finally {
      setSavingShortcut(false);
    }
  }

  async function handleExportBackup() {
    setExporting(true);
    try {
      const result = unwrapResult(await dataClient.backup.export({}));
      if (result.canceled) return;
      await loadSettings();
      onNotify('success', `Đã xuất bản sao lưu thành công: ${result.path}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Không thể xuất bản sao lưu');
    } finally {
      setExporting(false);
    }
  }

  async function handleConfirmRestore() {
    setConfirmRestoreOpen(false);
    setImporting(true);
    try {
      const result = unwrapResult(await dataClient.backup.import({}));
      if (result.canceled) return;
      const freshSettings = unwrapResult(await dataClient.settings.get());
      setSettings(freshSettings);
      onThemeChange(freshSettings.theme);
      onLanguageChange(freshSettings.language);
      onRestored();
      onNotify(
        'success',
        'Đã khôi phục dữ liệu thành công (bản dự phòng trước khi khôi phục đã được lưu tự động)',
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể khôi phục từ file sao lưu',
      );
    } finally {
      setImporting(false);
    }
  }

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    desc: string;
  }> = [
    {
      value: 'light',
      label: t('settingsThemeLight'),
      desc: t('settingsThemeLightDesc'),
    },
    {
      value: 'dark',
      label: t('settingsThemeDark'),
      desc: t('settingsThemeDarkDesc'),
    },
    {
      value: 'system',
      label: t('settingsThemeSystem'),
      desc: t('settingsThemeSystemDesc'),
    },
  ];

  const languageOptions: Array<{
    value: AppLanguage;
    label: string;
    desc: string;
  }> = [
    {
      value: 'vi',
      label: 'Tiếng Việt',
      desc: 'Hiển thị thuần tiếng Việt cho toàn bộ ứng dụng',
    },
    {
      value: 'en',
      label: 'English',
      desc: 'Display the entire workspace in English',
    },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-cozy-forest dark:text-cozy-cream">
          {t('settingsHeading')}
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          {t('settingsSubtitle')}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Language section */}
      <section className="rounded-2xl border border-cozy-sand/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-blue-600 dark:text-cozy-sage" />
          <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
            {t('settingsLanguageTitle')}
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {t('settingsLanguageDesc')}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {languageOptions.map((opt) => {
            const active = language === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                data-testid={`language-option-${opt.value}`}
                aria-pressed={active}
                onClick={() => void handleSelectLanguage(opt.value)}
                className={`relative flex flex-col items-start gap-1 rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-cozy-sage bg-cozy-sage/12 ring-1 ring-cozy-sage/60 dark:border-cozy-sage dark:bg-cozy-sage/18'
                    : 'border-cozy-sand/90 bg-cozy-cream/30 hover:border-cozy-sage/60 hover:bg-cozy-cream/65 dark:border-slate-800 dark:bg-slate-950/35 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-cozy-forest dark:text-cozy-cream">
                    {opt.label}
                  </p>
                  {active && (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-sm bg-blue-600 text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Theme section */}
      <section className="rounded-2xl border border-cozy-sand/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-amber-700 dark:text-cozy-gold" />
          <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
            {t('settingsThemeTitle')}
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {t('settingsThemeDesc')}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {themeOptions.map((opt) => {
            const active = theme === opt.value;
            const Icon =
              opt.value === 'light' ? Sun : opt.value === 'dark' ? Moon : Monitor;
            return (
              <button
                key={opt.value}
                type="button"
                data-testid={`theme-option-${opt.value}`}
                aria-pressed={active}
                onClick={() => handleSelectTheme(opt.value)}
                className={`flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-cozy-sage bg-cozy-sage/12 ring-1 ring-cozy-sage/60 dark:border-cozy-sage dark:bg-cozy-sage/18'
                    : 'border-cozy-sand/90 bg-cozy-cream/30 hover:border-cozy-sage/60 hover:bg-cozy-cream/65 dark:border-slate-800 dark:bg-slate-950/35 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <Icon
                    className={`h-4 w-4 ${
                      active
                        ? 'text-blue-600 dark:text-cozy-sage'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  {active && (
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-sm bg-blue-600 text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-cozy-forest dark:text-cozy-cream">
                    {opt.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {opt.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Global Shortcut section */}
      <section className="rounded-2xl border border-cozy-sand/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-blue-600 dark:text-cozy-sage" />
            <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
              {t('settingsShortcutTitle')}
            </h2>
          </div>

          {settings && (
            <span
              data-testid="shortcut-status-badge"
              className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium ${
                settings.globalShortcutStatus === 'REGISTERED'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : settings.globalShortcutStatus === 'CONFLICT'
                    ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300'
                    : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {settings.globalShortcutStatus === 'REGISTERED' ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Đang hoạt động</span>
                </>
              ) : settings.globalShortcutStatus === 'CONFLICT' ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Xung đột phím tắt</span>
                </>
              ) : (
                <span>Đã tắt</span>
              )}
            </span>
          )}
        </div>

        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Gọi cửa sổ Project Hub và mở nhanh Quick Access từ bất kỳ ứng dụng nào trên Windows. Trong ứng dụng, bạn luôn có thể bấm <kbd className="rounded border border-slate-300 px-1 font-mono text-[11px]">Ctrl+K</kbd>.
        </p>

        {shortcutError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {shortcutError}
          </div>
        )}

        <div className="mt-4 space-y-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              data-testid="shortcut-enabled-toggle"
              checked={shortcutEnabled}
              disabled={savingShortcut}
              onChange={(e) => {
                const next = e.target.checked;
                setShortcutEnabled(next);
                void handleSaveShortcut(shortcutInput, next);
              }}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span>Bật phím tắt toàn cục trên Windows</span>
          </label>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              aria-label="Tổ hợp phím tắt toàn cục"
              value={shortcutInput}
              disabled={!shortcutEnabled || savingShortcut}
              onChange={(e) => setShortcutInput(e.target.value)}
              placeholder="Ví dụ: CommandOrControl+Alt+P"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              disabled={!shortcutEnabled || savingShortcut}
              onClick={() => void handleSaveShortcut(shortcutInput, shortcutEnabled)}
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {savingShortcut ? 'Đang áp dụng...' : 'Áp dụng phím tắt'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-500">Gợi ý nhanh:</span>
            {SHORTCUT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={!shortcutEnabled || savingShortcut}
                onClick={() => {
                  setShortcutInput(preset);
                  void handleSaveShortcut(preset, true);
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {formatAcceleratorForDisplay(preset)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Data directory section */}
      <section className="rounded-2xl border border-cozy-sand/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-blue-600 dark:text-cozy-sage" />
          <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
            {t('settingsDataDirTitle')}
          </h2>
        </div>

        {loading || !settings ? (
          <div className="mt-4 h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
        ) : (
          <div className="mt-4 space-y-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="font-medium text-slate-500 dark:text-slate-400">
                File cơ sở dữ liệu
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <code
                  data-testid="settings-db-path"
                  className="truncate font-mono text-xs text-slate-800 dark:text-slate-200"
                >
                  {settings.dbPath}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyPath(settings.dbPath)}
                  title="Sao chép đường dẫn DB"
                  className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">
                Phiên bản ứng dụng:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  v{settings.appVersion}
                </strong>
              </span>

              <button
                type="button"
                onClick={handleOpenDataDir}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>Mở thư mục dữ liệu</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Backup & Restore section */}
      <section className="rounded-2xl border border-cozy-sand/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <HardDrive className="h-4 w-4 text-amber-700 dark:text-cozy-gold" />
          <h2 className="text-sm font-bold text-cozy-forest dark:text-cozy-cream">
            {t('settingsBackupTitle')}
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Sử dụng SQLite Online Backup API để tạo bản snapshot nhất quán (an toàn khi đang chạy WAL).
          Khi khôi phục, hệ thống kiểm tra tính toàn vẹn file trước và tự động sao lưu dự phòng dữ liệu hiện tại để rollback nếu có lỗi.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exporting || importing}
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Đang xuất sao lưu...' : 'Xuất bản sao lưu (.sqlite)'}</span>
          </button>

          <button
            type="button"
            disabled={exporting || importing}
            onClick={() => setConfirmRestoreOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Upload className="h-4 w-4" />
            <span>{importing ? 'Đang khôi phục...' : 'Khôi phục từ bản sao lưu'}</span>
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Lần sao lưu gần nhất:{' '}
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {settings?.lastBackupAt ? formatLocalDateTime(settings.lastBackupAt) : 'Chưa từng sao lưu'}
          </span>
        </p>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>
            <strong>Lưu ý quyền riêng tư:</strong> File sao lưu chứa metadata dự án, công việc, ghi chú và <em>đường dẫn cục bộ</em> trên máy tính — không chứa nội dung file gốc. Hãy cân nhắc trước khi chia sẻ vì đường dẫn có thể tiết lộ tên người dùng hoặc cấu trúc thư mục cá nhân.
          </p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmRestoreOpen}
        title="Khôi phục dữ liệu từ bản sao lưu?"
        message="Dữ liệu trong Project Hub sẽ được thay thế bằng nội dung của file sao lưu bạn chọn. Tiếp tục để mở hộp thoại chọn file?"
        safetyNote="An toàn: Ứng dụng sẽ kiểm tra toàn vẹn file backup trước, đồng thời tự động chụp một bản dự phòng (pre-restore) dữ liệu hiện tại và tự rollback nếu gặp lỗi. Thao tác này không tác động tới file/thư mục gốc của các dự án."
        confirmLabel="Chọn file để khôi phục"
        onConfirm={handleConfirmRestore}
        onCancel={() => setConfirmRestoreOpen(false)}
      />
    </div>
  );
}
