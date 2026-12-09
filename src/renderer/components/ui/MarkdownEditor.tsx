import { useState, type KeyboardEvent } from 'react';
import { Columns2, Eye, FileCode2 } from 'lucide-react';
import { MarkdownView } from './MarkdownView';

type EditorMode = 'write' | 'preview' | 'split';

interface MarkdownEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  emptyPreviewText?: string;
  minHeightClass?: string;
  writeLabel?: string;
  previewLabel?: string;
  splitLabel?: string;
  markdownHint?: string;
}

export function MarkdownEditor({
  id,
  label,
  value,
  onChange,
  placeholder,
  emptyPreviewText,
  minHeightClass = 'min-h-[240px]',
  writeLabel = 'Viết',
  previewLabel = 'Xem trước',
  splitLabel = 'Chia đôi',
  markdownHint = 'Hỗ trợ Markdown: # Tiêu đề, **đậm**, - [ ] checklist, ```code```, bảng...',
}: MarkdownEditorProps) {
  const [mode, setMode] = useState<EditorMode>('write');

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = `${value.slice(0, start)}  ${value.slice(end)}`;
      onChange(updated);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  }

  const modeBtnClass = (active: boolean) =>
    `inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
      active
        ? 'bg-cozy-sage/20 text-cozy-forest dark:bg-cozy-sage/25 dark:text-cozy-cream'
        : 'text-slate-500 hover:text-cozy-forest dark:text-slate-400 dark:hover:text-cozy-cream'
    }`;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-semibold text-cozy-forest dark:text-slate-200"
        >
          {label}
        </label>

        <div className="inline-flex rounded-lg border border-cozy-sand bg-cozy-cream/70 p-0.5 dark:border-slate-700 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setMode('write')}
            className={modeBtnClass(mode === 'write')}
          >
            <FileCode2 className="h-3 w-3" />
            <span>{writeLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={modeBtnClass(mode === 'split')}
          >
            <Columns2 className="h-3 w-3" />
            <span>{splitLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={modeBtnClass(mode === 'preview')}
          >
            <Eye className="h-3 w-3" />
            <span>{previewLabel}</span>
          </button>
        </div>
      </div>

      <div
        className={
          mode === 'split'
            ? 'grid grid-cols-1 gap-3 md:grid-cols-2'
            : 'block'
        }
      >
        {(mode === 'write' || mode === 'split') && (
          <textarea
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            spellCheck={false}
            className={`${minHeightClass} w-full resize-y rounded-xl border border-cozy-sand bg-white p-3.5 font-mono text-xs leading-relaxed text-cozy-forest placeholder:font-sans placeholder:text-slate-400 focus:border-cozy-sage focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream`}
          />
        )}

        {(mode === 'preview' || mode === 'split') && (
          <div
            className={`${minHeightClass} max-h-[420px] overflow-y-auto rounded-xl border border-cozy-sand bg-cozy-cream/45 p-4 dark:border-slate-700 dark:bg-slate-950/60`}
          >
            <MarkdownView
              content={value}
              emptyText={emptyPreviewText}
            />
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {markdownHint}
      </p>
    </div>
  );
}
