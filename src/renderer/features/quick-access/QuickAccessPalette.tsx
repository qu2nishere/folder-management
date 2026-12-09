import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  CheckSquare,
  CornerDownLeft,
  ExternalLink,
  FolderKanban,
  FolderOpen,
  Pin,
  Search,
  X,
} from 'lucide-react';
import { dataClient, unwrapResult } from '@renderer/lib/dataClient';
import { RESOURCE_TYPE_LABELS } from '@renderer/lib/format';
import { searchQuickAccess } from '@shared/domain';
import type { Project, QuickAccessItem, Resource, Task } from '@shared/types';

interface QuickAccessPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenTask: (taskId: string) => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}

export function QuickAccessPalette({
  open,
  onClose,
  onOpenProject,
  onOpenTask,
  onNotify,
}: QuickAccessPaletteProps) {
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    setLoading(true);

    let cancelled = false;
    async function loadAll() {
      try {
        const [pRes, rRes, tRes] = await Promise.all([
          dataClient.projects.list({ includeArchived: false }),
          dataClient.resources.list({}),
          dataClient.tasks.list({ view: 'ALL' }),
        ]);
        if (cancelled) return;
        setProjects(unwrapResult(pRes));
        setResources(unwrapResult(rRes));
        setTasks(unwrapResult(tRes));
      } catch {
        // Keep empty list on failure
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadAll();
    window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      cancelled = true;
    };
  }, [open]);

  const results = useMemo(
    () => searchQuickAccess({ query, projects, resources, tasks, limit: 18 }),
    [query, projects, resources, tasks],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  async function handleSelect(item: QuickAccessItem) {
    if (item.kind === 'PROJECT') {
      onClose();
      onOpenProject(item.id);
      return;
    }

    if (item.kind === 'TASK') {
      onClose();
      onOpenTask(item.id);
      return;
    }

    // RESOURCE: open directly in OS shell / browser
    onClose();
    const res = await dataClient.resources.open(item.id);
    if (!res.ok) {
      onNotify('error', res.error.message);
      return;
    }
    onNotify('success', `Đã mở nhanh "${item.title}"`);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((i) => (i + 1) % results.length);
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((i) => (i - 1 + results.length) % results.length);
      }
      return;
    }
    if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault();
      void handleSelect(results[activeIndex]);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 px-4 pt-20 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Access Command Palette"
      data-testid="quick-access-palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-blue-600" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tìm nhanh Dự án, Tài nguyên (mở ngay) hoặc Công việc..."
            aria-label="Tìm kiếm Quick Access"
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Quick Access"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {loading ? (
            <div className="space-y-2 p-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-11 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : results.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Không tìm thấy dự án, tài nguyên hay công việc nào khớp "{query}".
            </p>
          ) : (
            <ul role="listbox" className="space-y-1">
              {results.map((item, idx) => {
                const isActive = idx === activeIndex;
                const Icon =
                  item.kind === 'PROJECT'
                    ? FolderKanban
                    : item.kind === 'RESOURCE'
                      ? FolderOpen
                      : CheckSquare;
                const kindLabel =
                  item.kind === 'PROJECT'
                    ? 'Dự án'
                    : item.kind === 'RESOURCE'
                      ? item.resourceType
                        ? RESOURCE_TYPE_LABELS[item.resourceType]
                        : 'Tài nguyên'
                      : 'Công việc';

                return (
                  <li key={`${item.kind}-${item.id}`} role="option" aria-selected={isActive}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => void handleSelect(item)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        isActive
                          ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/70 dark:text-blue-100'
                          : 'text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className={`rounded-lg p-1.5 ${
                            item.kind === 'PROJECT'
                              ? 'bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400'
                              : item.kind === 'RESOURCE'
                                ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
                                : 'bg-violet-100 text-violet-600 dark:bg-violet-950 dark:text-violet-400'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold">
                              {item.title}
                            </span>
                            {item.isPinned && (
                              <Pin className="h-3 w-3 shrink-0 text-blue-500" />
                            )}
                          </div>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {item.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 uppercase dark:bg-slate-800 dark:text-slate-300">
                          {kindLabel}
                        </span>
                        {item.kind === 'RESOURCE' && (
                          <ExternalLink className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span>↑↓ Chọn mục</span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="h-3 w-3" /> Enter để mở ngay
            </span>
            <span>Esc để đóng</span>
          </div>
          <span>Quick Access</span>
        </div>
      </div>
    </div>
  );
}
