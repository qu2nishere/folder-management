import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Compass,
  FolderKanban,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  Moon,
  Pin,
  Settings,
  Sun,
} from 'lucide-react';
import { useI18n } from '@renderer/lib/i18n';
import type { Project, ThemePreference } from '@shared/types';

export type NavSection =
  | 'dashboard'
  | 'daily-plan'
  | 'projects'
  | 'tasks'
  | 'resources'
  | 'calendar'
  | 'settings';

const SIDEBAR_STORAGE_KEY = 'project_hub_sidebar_width';
const DEFAULT_WIDTH = 264;
const COMPACT_WIDTH = 72;
const COMPACT_THRESHOLD = 132;
const MIN_EXPANDED_WIDTH = 188;
const MAX_WIDTH = 400;

function readInitialSidebarWidth(): number {
  try {
    const raw = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (!raw) return DEFAULT_WIDTH;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_WIDTH;
    if (parsed <= COMPACT_THRESHOLD) return COMPACT_WIDTH;
    return Math.min(MAX_WIDTH, Math.max(MIN_EXPANDED_WIDTH, Math.round(parsed)));
  } catch {
    return DEFAULT_WIDTH;
  }
}

interface SidebarProps {
  activeSection: NavSection;
  selectedProjectId: string | null;
  pinnedProjects: Project[];
  theme: ThemePreference;
  resolvedDark: boolean;
  onSelectSection: (section: NavSection) => void;
  onSelectProject: (projectId: string) => void;
  onToggleTheme: () => void;
}

export function Sidebar({
  activeSection,
  selectedProjectId,
  pinnedProjects,
  theme,
  resolvedDark,
  onSelectSection,
  onSelectProject,
  onToggleTheme,
}: SidebarProps) {
  const { t } = useI18n();
  const [width, setWidth] = useState<number>(() => readInitialSidebarWidth());
  const [isResizing, setIsResizing] = useState(false);
  const lastExpandedWidthRef = useRef<number>(
    width > COMPACT_THRESHOLD ? width : DEFAULT_WIDTH,
  );

  const isCompact = width <= COMPACT_THRESHOLD;

  useEffect(() => {
    if (width > COMPACT_THRESHOLD) {
      lastExpandedWidthRef.current = width;
    }
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(width));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [width]);

  useEffect(() => {
    if (!isResizing) return;

    const handleMove = (event: MouseEvent) => {
      const nextX = event.clientX;
      if (nextX < COMPACT_THRESHOLD) {
        setWidth(COMPACT_WIDTH);
      } else {
        const clamped = Math.min(
          MAX_WIDTH,
          Math.max(MIN_EXPANDED_WIDTH, Math.round(nextX)),
        );
        setWidth(clamped);
      }
    };

    const handleUp = () => {
      setIsResizing(false);
    };

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [isResizing]);

  function handleToggleCompact() {
    if (isCompact) {
      setWidth(lastExpandedWidthRef.current || DEFAULT_WIDTH);
    } else {
      setWidth(COMPACT_WIDTH);
    }
  }

  const navBtnClass = (active: boolean) =>
    `group flex w-full items-center rounded-xl text-left text-[13.5px] transition-colors duration-150 ${
      isCompact ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2'
    } ${
      active
        ? 'border border-cozy-sage/45 bg-cozy-sage/18 font-semibold text-cozy-forest shadow-2xs dark:border-cozy-sage/40 dark:bg-cozy-sage/22 dark:text-cozy-cream'
        : 'border border-transparent font-medium text-slate-700 hover:bg-cozy-sand/50 hover:text-cozy-forest dark:text-slate-300 dark:hover:bg-slate-800/75 dark:hover:text-cozy-cream'
    }`;

  return (
    <aside
      data-testid="app-sidebar"
      style={{ width: `${width}px` }}
      className={`relative flex shrink-0 flex-col border-r border-cozy-sand bg-[#FAF6EE] dark:border-slate-800 dark:bg-[#232C27] ${
        isResizing ? '' : 'transition-[width] duration-150 ease-out'
      }`}
    >
      {/* Brand header */}
      <div
        className={`flex h-14 items-center border-b border-cozy-sand/90 dark:border-slate-800 ${
          isCompact ? 'justify-center px-2' : 'justify-between px-3.5'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-cozy-gold/40 bg-cozy-forest text-cozy-gold shadow-xs dark:bg-cozy-gold/15">
            <Compass className="h-4 w-4" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold tracking-wide text-cozy-forest dark:text-cozy-cream">
                PROJECT HUB
              </p>
              <p className="truncate text-[10.5px] font-medium text-amber-700 dark:text-cozy-gold">
                {t('appTagline')}
              </p>
            </div>
          )}
        </div>

        {!isCompact && (
          <button
            type="button"
            onClick={handleToggleCompact}
            title={t('navCollapseSidebar')}
            aria-label={t('navCollapseSidebar')}
            className="rounded-lg p-1 text-slate-500 transition hover:bg-cozy-sand/60 hover:text-cozy-forest dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cozy-cream"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {isCompact && (
        <div className="flex justify-center border-b border-cozy-sand/60 py-1.5 dark:border-slate-800/80">
          <button
            type="button"
            onClick={handleToggleCompact}
            title={t('navExpandSidebar')}
            aria-label={t('navExpandSidebar')}
            className="rounded-lg p-1 text-slate-500 transition hover:bg-cozy-sand/60 hover:text-cozy-forest dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-cozy-cream"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav
        className="flex-1 space-y-3.5 overflow-y-auto px-3 py-3.5"
        aria-label="Điều hướng chính"
      >
        {/* Cụm 1: Tổng quan & Lịch */}
        <section
          data-testid="sidebar-group-overview"
          aria-label={t('navGroupOverview')}
          className="rounded-2xl border border-cozy-sand/70 bg-cozy-cream/55 p-1.5 dark:border-slate-800/90 dark:bg-[#1E2622]/70"
        >
          {!isCompact && (
            <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold tracking-wider text-amber-700/90 uppercase dark:text-cozy-gold">
              {t('navGroupOverview')}
            </p>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              title={t('navDashboard')}
              onClick={() => onSelectSection('dashboard')}
              className={navBtnClass(
                activeSection === 'dashboard' && !selectedProjectId,
              )}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0 text-cozy-sage" />
              <span className={isCompact ? 'sr-only' : 'truncate'}>
                {t('navDashboard')}
              </span>
            </button>

            <button
              type="button"
              title={t('navCalendar')}
              onClick={() => onSelectSection('calendar')}
              className={navBtnClass(activeSection === 'calendar')}
            >
              <Calendar className="h-4 w-4 shrink-0 text-cozy-gold" />
              <span className={isCompact ? 'sr-only' : 'truncate'}>
                {t('navCalendar')}
              </span>
            </button>
          </div>
        </section>

        {/* Cụm 2: Các chức năng làm việc còn lại */}
        <section
          data-testid="sidebar-group-workspace"
          aria-label={t('navGroupWorkspace')}
          className="rounded-2xl border border-cozy-sand/70 bg-cozy-cream/55 p-1.5 dark:border-slate-800/90 dark:bg-[#1E2622]/70"
        >
          {!isCompact && (
            <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              {t('navGroupWorkspace')}
            </p>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              title={t('navDailyPlan')}
              onClick={() => onSelectSection('daily-plan')}
              className={navBtnClass(activeSection === 'daily-plan')}
            >
              <ListChecks className="h-4 w-4 shrink-0 text-cozy-sage" />
              <span className={isCompact ? 'sr-only' : 'truncate'}>
                {t('navDailyPlan')}
              </span>
            </button>

            <button
              type="button"
              title={t('navProjects')}
              onClick={() => onSelectSection('projects')}
              className={navBtnClass(
                activeSection === 'projects' && !selectedProjectId,
              )}
            >
              <FolderKanban className="h-4 w-4 shrink-0 text-cozy-sage" />
              <span className={isCompact ? 'sr-only' : 'truncate'}>
                {t('navProjects')}
              </span>
            </button>

            <button
              type="button"
              title={t('navTasks')}
              onClick={() => onSelectSection('tasks')}
              className={navBtnClass(activeSection === 'tasks')}
            >
              <CheckSquare className="h-4 w-4 shrink-0 text-cozy-sage" />
              <span className={isCompact ? 'sr-only' : 'truncate'}>
                {t('navTasks')}
              </span>
            </button>

            <button
              type="button"
              title={t('navResources')}
              onClick={() => onSelectSection('resources')}
              className={navBtnClass(activeSection === 'resources')}
            >
              <FolderOpen className="h-4 w-4 shrink-0 text-cozy-gold" />
              <span className={isCompact ? 'sr-only' : 'truncate'}>
                {t('navResources')}
              </span>
            </button>
          </div>
        </section>

        {/* Pinned Projects */}
        {!isCompact && (
          <div className="pt-1">
            <div className="mb-2 flex items-center gap-1.5 px-2.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              <Pin className="h-3 w-3 text-cozy-gold" />
              <span>{t('navPinnedProjects')}</span>
            </div>

            {pinnedProjects.length === 0 ? (
              <p className="px-2.5 text-xs text-slate-400 dark:text-slate-500">
                {t('navNoPinnedProjects')}
              </p>
            ) : (
              <ul className="space-y-1">
                {pinnedProjects.map((project) => {
                  const isSelected = selectedProjectId === project.id;
                  return (
                    <li key={project.id}>
                      <button
                        type="button"
                        onClick={() => onSelectProject(project.id)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-sm transition ${
                          isSelected
                            ? 'bg-cozy-sage/18 font-semibold text-cozy-forest dark:bg-cozy-sage/20 dark:text-cozy-cream'
                            : 'text-slate-700 hover:bg-cozy-sand/55 dark:text-slate-300 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-cozy-sand/60 dark:ring-slate-700"
                          style={{ backgroundColor: project.color ?? '#86A789' }}
                        />
                        <span className="truncate">{project.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </nav>

      {/* Footer: Settings & Theme */}
      <div className="space-y-1 border-t border-cozy-sand/90 p-3 dark:border-slate-800">
        <button
          type="button"
          title={t('navSettings')}
          onClick={() => onSelectSection('settings')}
          className={navBtnClass(activeSection === 'settings')}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span className={isCompact ? 'sr-only' : 'truncate'}>
            {t('navSettings')}
          </span>
        </button>

        <button
          type="button"
          title={resolvedDark ? t('themeLight') : t('themeDark')}
          onClick={onToggleTheme}
          className={`flex w-full items-center rounded-xl text-xs font-medium text-slate-600 transition hover:bg-cozy-sand/55 hover:text-cozy-forest dark:text-slate-300 dark:hover:bg-slate-800 ${
            isCompact ? 'justify-center px-2 py-2' : 'justify-between px-3 py-2'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2">
            {resolvedDark ? (
              <Sun className="h-4 w-4 shrink-0 text-cozy-gold" />
            ) : (
              <Moon className="h-4 w-4 shrink-0 text-cozy-forest" />
            )}
            <span className={isCompact ? 'sr-only' : 'truncate'}>
              {resolvedDark ? t('themeLight') : t('themeDark')}
            </span>
          </span>
          {!isCompact && (
            <span className="shrink-0 rounded-md border border-cozy-sand bg-cozy-cream px-1.5 py-0.5 text-[10px] font-semibold text-cozy-forest dark:border-slate-700 dark:bg-slate-800 dark:text-cozy-gold">
              {theme === 'light'
                ? t('themeLabelLight')
                : theme === 'dark'
                  ? t('themeLabelDark')
                  : t('themeLabelSystem')}
            </span>
          )}
        </button>
      </div>

      {/* Drag-to-resize handle on right edge */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t('navResizeHint')}
        aria-valuemin={COMPACT_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={width}
        data-testid="sidebar-resize-handle"
        title={t('navResizeHint')}
        onMouseDown={(e) => {
          e.preventDefault();
          setIsResizing(true);
        }}
        onDoubleClick={() => setWidth(DEFAULT_WIDTH)}
        className={`group absolute top-0 right-0 z-20 flex h-full w-2 translate-x-1/2 cursor-col-resize items-center justify-center`}
      >
        <div
          className={`h-full w-0.5 transition-colors ${
            isResizing
              ? 'bg-cozy-gold'
              : 'bg-transparent group-hover:bg-cozy-sage'
          }`}
        />
        <span
          className={`pointer-events-none absolute top-1/2 h-8 w-1.5 -translate-y-1/2 rounded-full transition-opacity ${
            isResizing
              ? 'bg-cozy-gold opacity-100'
              : 'bg-cozy-sage/80 opacity-0 group-hover:opacity-100'
          }`}
        />
      </div>
    </aside>
  );
}
