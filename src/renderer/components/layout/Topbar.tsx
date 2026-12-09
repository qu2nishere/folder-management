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
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-cozy-sand/90 bg-[#FAF6EE]/95 px-6 dark:border-slate-800 dark:bg-[#232C27]/95">
      <div className="flex max-w-2xl flex-1 items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 w-full rounded-xl border border-cozy-sand/90 bg-cozy-cream/85 pr-3 pl-9 text-xs text-cozy-forest placeholder:text-slate-500 transition-colors focus:border-cozy-sage focus:bg-white focus:ring-2 focus:ring-cozy-sage/25 focus:outline-none dark:border-slate-700/90 dark:bg-slate-950/85 dark:text-cozy-cream dark:placeholder:text-slate-400 dark:focus:border-cozy-sage dark:focus:bg-slate-900"
          />
        </div>

        <button
          type="button"
          onClick={onOpenQuickAccess}
          title={t('quickAccessTooltip')}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-cozy-sand/90 bg-cozy-cream/85 px-3 text-xs font-medium text-cozy-forest transition-colors hover:border-cozy-gold/70 hover:bg-cozy-sand/40 dark:border-slate-700/90 dark:bg-slate-800/85 dark:text-cozy-cream dark:hover:border-cozy-gold/50 dark:hover:bg-slate-800"
        >
          <Command className="h-3.5 w-3.5 text-amber-700 dark:text-cozy-gold" />
          <span>{t('quickAccess')}</span>
          <kbd className="rounded-md border border-cozy-sand bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 dark:border-slate-600 dark:bg-slate-900 dark:text-cozy-gold">
            Ctrl+K
          </kbd>
        </button>
      </div>

      <button
        type="button"
        onClick={onPrimaryAction}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.98] focus:ring-2 focus:ring-cozy-sage focus:ring-offset-1 focus:outline-none dark:ring-offset-slate-950"
      >
        <Plus className="h-4 w-4" />
        <span>{primaryActionLabel}</span>
      </button>
    </header>
  );
}
