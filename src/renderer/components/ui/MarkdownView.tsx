import { Fragment, useMemo } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import {
  parseMarkdownBlocks,
  parseMarkdownInline,
  type MarkdownBlock,
} from '@shared/domain';

interface MarkdownViewProps {
  content: string | null | undefined;
  emptyText?: string;
  className?: string;
}

function renderInline(text: string, keyPrefix: string) {
  const tokens = parseMarkdownInline(text);
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'code':
        return (
          <code
            key={key}
            className="rounded-md border border-cozy-sand/80 bg-cozy-cream px-1.5 py-0.5 font-mono text-[0.85em] text-cozy-forest dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-gold"
          >
            {token.value}
          </code>
        );
      case 'bold':
        return (
          <strong
            key={key}
            className="font-semibold text-cozy-forest dark:text-cozy-cream"
          >
            {token.value}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {token.value}
          </em>
        );
      case 'strike':
        return (
          <del key={key} className="line-through opacity-70">
            {token.value}
          </del>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noreferrer noopener"
            className="font-medium text-blue-600 underline decoration-cozy-sage/60 underline-offset-2 hover:text-blue-700 dark:text-cozy-sage dark:hover:text-cozy-gold"
          >
            {token.label}
          </a>
        );
      default:
        return <Fragment key={key}>{token.value}</Fragment>;
    }
  });
}

function renderBlock(block: MarkdownBlock, idx: number) {
  const key = `md-${idx}`;
  switch (block.type) {
    case 'heading': {
      const classes: Record<number, string> = {
        1: 'mt-4 mb-2 border-b border-cozy-sand pb-1.5 text-lg font-bold text-cozy-forest first:mt-0 dark:border-slate-800 dark:text-cozy-cream',
        2: 'mt-4 mb-2 text-base font-bold text-cozy-forest first:mt-0 dark:text-cozy-cream',
        3: 'mt-3 mb-1.5 text-sm font-bold text-cozy-forest first:mt-0 dark:text-cozy-cream',
        4: 'mt-3 mb-1 text-sm font-semibold text-cozy-forest first:mt-0 dark:text-cozy-cream',
        5: 'mt-2 mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600 first:mt-0 dark:text-slate-300',
        6: 'mt-2 mb-1 text-xs font-semibold text-slate-500 first:mt-0 dark:text-slate-400',
      };
      const Tag = `h${block.level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
      return (
        <Tag key={key} className={classes[block.level]}>
          {renderInline(block.text, key)}
        </Tag>
      );
    }
    case 'code':
      return (
        <div
          key={key}
          className="my-3 overflow-hidden rounded-xl border border-cozy-sand bg-[#F3EDE0] dark:border-slate-800 dark:bg-slate-950"
        >
          {block.language && (
            <div className="border-b border-cozy-sand/80 px-3 py-1 font-mono text-[10px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:text-cozy-gold">
              {block.language}
            </div>
          )}
          <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-cozy-forest dark:text-cozy-cream">
            <code>{block.content}</code>
          </pre>
        </div>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-3 rounded-r-xl border-l-4 border-cozy-gold bg-cozy-cream/70 px-4 py-2.5 text-sm text-slate-700 italic dark:border-cozy-gold/70 dark:bg-slate-950/60 dark:text-slate-300"
        >
          {block.lines.map((line, li) => (
            <p key={`${key}-q-${li}`} className={li > 0 ? 'mt-1' : ''}>
              {renderInline(line, `${key}-q-${li}`)}
            </p>
          ))}
        </blockquote>
      );
    case 'hr':
      return (
        <hr
          key={key}
          className="my-4 border-cozy-sand dark:border-slate-800"
        />
      );
    case 'table':
      return (
        <div
          key={key}
          className="my-3 overflow-x-auto rounded-xl border border-cozy-sand dark:border-slate-800"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-cozy-sand bg-cozy-cream/80 dark:border-slate-800 dark:bg-slate-950/80">
                {block.headers.map((h, hi) => (
                  <th
                    key={`${key}-th-${hi}`}
                    className="px-3 py-2 font-semibold text-cozy-forest dark:text-cozy-cream"
                  >
                    {renderInline(h, `${key}-th-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-cozy-sand/70 dark:divide-slate-800">
              {block.rows.map((row, ri) => (
                <tr key={`${key}-tr-${ri}`}>
                  {row.map((cell, ci) => (
                    <td
                      key={`${key}-td-${ri}-${ci}`}
                      className="px-3 py-2 text-slate-700 dark:text-slate-300"
                    >
                      {renderInline(cell, `${key}-td-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'list': {
      const hasChecklist = block.items.some((item) => item.checked !== null);
      if (block.ordered) {
        return (
          <ol
            key={key}
            className="my-2.5 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
          >
            {block.items.map((item, li) => (
              <li
                key={`${key}-li-${li}`}
                style={item.indent > 0 ? { marginLeft: `${item.indent * 16}px` } : undefined}
              >
                {renderInline(item.text, `${key}-li-${li}`)}
              </li>
            ))}
          </ol>
        );
      }

      return (
        <ul
          key={key}
          className={`my-2.5 space-y-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300 ${
            hasChecklist ? 'pl-1' : 'list-disc pl-5'
          }`}
        >
          {block.items.map((item, li) => (
            <li
              key={`${key}-li-${li}`}
              style={item.indent > 0 ? { marginLeft: `${item.indent * 16}px` } : undefined}
              className={
                item.checked !== null ? 'flex list-none items-start gap-2' : ''
              }
            >
              {item.checked !== null && (
                <span className="mt-0.5 shrink-0">
                  {item.checked ? (
                    <CheckSquare className="h-4 w-4 text-cozy-sage" />
                  ) : (
                    <Square className="h-4 w-4 text-slate-400" />
                  )}
                </span>
              )}
              <span className={item.checked ? 'line-through opacity-75' : ''}>
                {renderInline(item.text, `${key}-li-${li}`)}
              </span>
            </li>
          ))}
        </ul>
      );
    }
    case 'paragraph':
      return (
        <p
          key={key}
          className="my-2 text-sm leading-relaxed text-slate-700 first:mt-0 last:mb-0 dark:text-slate-300"
        >
          {block.lines.map((line, li) => (
            <Fragment key={`${key}-p-${li}`}>
              {li > 0 && <br />}
              {renderInline(line, `${key}-p-${li}`)}
            </Fragment>
          ))}
        </p>
      );
  }
}

export function MarkdownView({
  content,
  emptyText,
  className = '',
}: MarkdownViewProps) {
  const blocks = useMemo(
    () => (content && content.trim() ? parseMarkdownBlocks(content) : []),
    [content],
  );

  if (blocks.length === 0) {
    return (
      <p className={`text-sm text-slate-500 italic dark:text-slate-400 ${className}`}>
        {emptyText ?? ''}
      </p>
    );
  }

  return (
    <div data-testid="markdown-view" className={`break-words ${className}`}>
      {blocks.map((block, idx) => renderBlock(block, idx))}
    </div>
  );
}
