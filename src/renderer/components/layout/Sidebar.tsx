import {
  Calendar,
  CheckSquare,
  FolderKanban,
  FolderOpen,
  LayoutDashboard,
  ListChecks,
  Moon,
  Pin,
  Settings,
  Sun,
} from 'lucide-react';
import type { Project, ThemePreference } from '@shared/types';

export type NavSection =
  | 'dashboard'
  | 'daily-plan'
  | 'projects'
  | 'tasks'
  | 'resources'
  | 'calendar'
  | 'settings';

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
  const navBtnClass = (active: boolean) =>
    `flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active
        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
    }`;

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
          <FolderKanban className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100">
            PROJECT HUB
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            v0.1 • Full Offline
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto p-3" aria-label="Điều hướng chính">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectSection('dashboard')}
            className={navBtnClass(activeSection === 'dashboard' && !selectedProjectId)}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span>Tổng quan (Dashboard)</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('daily-plan')}
            className={navBtnClass(activeSection === 'daily-plan')}
          >
            <ListChecks className="h-4 w-4 shrink-0" />
            <span>Kế hoạch ngày (Daily Plan)</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('projects')}
            className={navBtnClass(activeSection === 'projects' && !selectedProjectId)}
          >
            <FolderKanban className="h-4 w-4 shrink-0" />
            <span>Dự án (Projects)</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('tasks')}
            className={navBtnClass(activeSection === 'tasks')}
          >
            <CheckSquare className="h-4 w-4 shrink-0" />
            <span>Công việc (Tasks)</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('resources')}
            className={navBtnClass(activeSection === 'resources')}
          >
            <FolderOpen className="h-4 w-4 shrink-0" />
            <span>Tài nguyên (Resources)</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('calendar')}
            className={navBtnClass(activeSection === 'calendar')}
          >
            <Calendar className="h-4 w-4 shrink-0" />
            <span>Lịch (Calendar)</span>
          </button>
        </div>

        <div>
          <div className="mb-2 flex items-center gap-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            <Pin className="h-3 w-3" />
            <span>Dự án đã ghim</span>
          </div>

          {pinnedProjects.length === 0 ? (
            <p className="px-3 text-xs text-slate-400 dark:text-slate-500">
              Chưa có dự án nào được ghim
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
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-sm transition ${
                        isSelected
                          ? 'bg-blue-50 font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: project.color ?? '#2563eb' }}
                      />
                      <span className="truncate">{project.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </nav>

      <div className="space-y-1 border-t border-slate-200 p-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => onSelectSection('settings')}
          className={navBtnClass(activeSection === 'settings')}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span>Cài đặt (Settings)</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span className="flex items-center gap-2">
            {resolvedDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-500" />
            )}
            <span>{resolvedDark ? 'Chế độ sáng' : 'Chế độ tối'}</span>
          </span>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase dark:bg-slate-800">
            {theme}
          </span>
        </button>
      </div>
    </aside>
  );
}
