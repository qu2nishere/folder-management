import type { RefObject } from 'react';
import { Command, Plus, Search } from 'lucide-react';
import { useI18n } from '@renderer/lib/i18n';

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
  const { t } = useI18n();
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-cozy-sand bg-[#FAF6EE] px-6 dark:border-slate-800 dark:bg-[#232C27]">
      <div className="flex max-w-xl flex-1 items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-xl border border-cozy-sand bg-cozy-cream py-1.5 pr-3 pl-9 text-sm text-cozy-forest placeholder:text-slate-400 focus:border-cozy-sage focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream dark:focus:border-cozy-sage"
          />
        </div>

        <button
          type="button"
          onClick={onOpenQuickAccess}
          title={t('quickAccessTooltip')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cozy-sand bg-cozy-cream px-2.5 py-1.5 text-xs font-medium text-cozy-forest transition hover:border-cozy-gold/60 hover:bg-cozy-sand/40 dark:border-slate-700 dark:bg-slate-800 dark:text-cozy-cream dark:hover:bg-slate-700"
        >
          <Command className="h-3.5 w-3.5 text-cozy-gold" />
          <span>{t('quickAccess')}</span>
          <kbd className="rounded border border-cozy-sand bg-white px-1 py-0.2 font-mono text-[10px] text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-cozy-gold">
            Ctrl+K
          </kbd>
        </button>
      </div>

      <button
        type="button"
        onClick={onPrimaryAction}
        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 focus:ring-2 focus:ring-cozy-sage focus:ring-offset-1 focus:outline-none"
      >
        <Plus className="h-4 w-4" />
        <span>{primaryActionLabel}</span>
      </button>
    </header>
  );
}
