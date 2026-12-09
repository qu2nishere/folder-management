import type { RefObject } from 'react';
import { Command, Plus, Search } from 'lucide-react';

interface TopbarProps {
  search: string;
  searchPlaceholder: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  primaryActionLabel: string;
  onSearchChange: (value: string) => void;
  onPrimaryAction: () => void;
  onOpenQuickAccess: () => void;
}

export function Topbar({
  search,
  searchPlaceholder,
  searchInputRef,
  primaryActionLabel,
  onSearchChange,
  onPrimaryAction,
  onOpenQuickAccess,
}: TopbarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex max-w-xl flex-1 items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-blue-400"
          />
        </div>

        <button
          type="button"
          onClick={onOpenQuickAccess}
          title="Mở Quick Access Command Palette (Ctrl+K)"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <Command className="h-3.5 w-3.5" />
          <span>Quick Access</span>
          <kbd className="rounded border border-slate-300 bg-white px-1 py-0.2 font-mono text-[10px] text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400">
            Ctrl+K
          </kbd>
        </button>
      </div>

      <button
        type="button"
        onClick={onPrimaryAction}
        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 focus:outline-none"
      >
        <Plus className="h-4 w-4" />
        <span>{primaryActionLabel}</span>
      </button>
    </header>
  );
}
