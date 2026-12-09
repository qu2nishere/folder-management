import { createElement, Fragment, useMemo, type ReactNode } from 'react';
import { isSafeMarkdownHref } from '@shared/domain';
import {
  isRichTextEmpty,
  looksLikeRichHtml,
  sanitizeRichHtml,
} from '@renderer/lib/richText';

interface RichTextViewProps {
  content: string | null | undefined;
  emptyText?: string;
  className?: string;
}

function domNodeToReact(node: Node, key: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const children = Array.from(el.childNodes).map((child, idx) =>
    domNodeToReact(child, `${key}-${idx}`),
  );

  switch (tag) {
    case 'h1':
      return (
        <h1
          key={key}
          className="mt-4 mb-2 border-b border-cozy-sand pb-1.5 text-lg font-bold text-cozy-forest first:mt-0 dark:border-slate-800 dark:text-cozy-cream"
        >
          {children}
        </h1>
      );
    case 'h2':
      return (
        <h2
          key={key}
          className="mt-4 mb-2 text-base font-bold text-cozy-forest first:mt-0 dark:text-cozy-cream"
        >
          {children}
        </h2>
      );
    case 'h3':
      return (
        <h3
          key={key}
          className="mt-3 mb-1.5 text-sm font-bold text-cozy-forest first:mt-0 dark:text-cozy-cream"
        >
          {children}
        </h3>
      );
    case 'h4':
    case 'h5':
    case 'h6':
      return createElement(
        tag,
        {
          key,
          className:
            'mt-3 mb-1 text-sm font-semibold text-cozy-forest first:mt-0 dark:text-cozy-cream',
        },
        children,
      );
    case 'p':
      return (
        <p
          key={key}
          className="my-2 text-sm leading-relaxed text-slate-700 first:mt-0 last:mb-0 dark:text-slate-300"
        >
          {children}
        </p>
      );
    case 'div':
      return (
        <div
          key={key}
          className="my-1.5 text-sm leading-relaxed text-slate-700 first:mt-0 last:mb-0 dark:text-slate-300"
        >
          {children}
        </div>
      );
    case 'br':
      return <br key={key} />;
    case 'hr':
      return (
        <hr key={key} className="my-4 border-cozy-sand dark:border-slate-800" />
      );
    case 'strong':
      return (
        <strong
          key={key}
          className="font-semibold text-cozy-forest dark:text-cozy-cream"
        >
          {children}
        </strong>
      );
    case 'em':
      return (
        <em key={key} className="italic">
          {children}
        </em>
      );
    case 'u':
      return (
        <u key={key} className="underline underline-offset-2">
          {children}
        </u>
      );
    case 'del':
      return (
        <del key={key} className="line-through opacity-75">
          {children}
        </del>
      );
    case 'code':
      return (
        <code
          key={key}
          className="rounded-md border border-cozy-sand/80 bg-cozy-cream px-1.5 py-0.5 font-mono text-[0.85em] text-cozy-forest dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-gold"
        >
          {children}
        </code>
      );
    case 'pre':
      return (
        <pre
          key={key}
          className="my-3 overflow-x-auto rounded-xl border border-cozy-sand bg-[#F3EDE0] p-3.5 font-mono text-xs leading-relaxed text-cozy-forest dark:border-slate-800 dark:bg-slate-950 dark:text-cozy-cream [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit"
        >
          {children}
        </pre>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-3 rounded-r-xl border-l-4 border-cozy-gold bg-cozy-cream/70 px-4 py-2.5 text-sm text-slate-700 italic dark:border-cozy-gold/70 dark:bg-slate-950/60 dark:text-slate-300"
        >
          {children}
        </blockquote>
      );
    case 'ul':
      return (
        <ul
          key={key}
          className="my-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
        >
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol
          key={key}
          className="my-2.5 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
        >
          {children}
        </ol>
      );
    case 'li':
      return <li key={key}>{children}</li>;
    case 'table':
      return (
        <div
          key={key}
          className="my-3 overflow-x-auto rounded-xl border border-cozy-sand dark:border-slate-800"
        >
          <table className="w-full border-collapse text-left text-xs">
            {children}
          </table>
        </div>
      );
    case 'thead':
      return (
        <thead
          key={key}
          className="border-b border-cozy-sand bg-cozy-cream/85 dark:border-slate-800 dark:bg-slate-950/80"
        >
          {children}
        </thead>
      );
    case 'tbody':
      return (
        <tbody
          key={key}
          className="divide-y divide-cozy-sand/70 dark:divide-slate-800"
        >
          {children}
        </tbody>
      );
    case 'tfoot':
      return (
        <tfoot
          key={key}
          className="border-t border-cozy-sand bg-cozy-cream/60 dark:border-slate-800 dark:bg-slate-950/60"
        >
          {children}
        </tfoot>
      );
    case 'tr':
      return (
        <tr
          key={key}
          className="divide-x divide-cozy-sand/60 dark:divide-slate-800"
        >
          {children}
        </tr>
      );
    case 'th': {
      const colSpan = Number(el.getAttribute('colspan')) || undefined;
      const rowSpan = Number(el.getAttribute('rowspan')) || undefined;
      return (
        <th
          key={key}
          colSpan={colSpan}
          rowSpan={rowSpan}
          className="px-3 py-2 font-semibold text-cozy-forest dark:text-cozy-cream"
        >
          {children}
        </th>
      );
    }
    case 'td': {
      const colSpan = Number(el.getAttribute('colspan')) || undefined;
      const rowSpan = Number(el.getAttribute('rowspan')) || undefined;
      return (
        <td
          key={key}
          colSpan={colSpan}
          rowSpan={rowSpan}
          className="px-3 py-2 text-slate-700 dark:text-slate-300"
        >
          {children}
        </td>
      );
    }
    case 'a': {
      const href = (el.getAttribute('href') ?? '').trim();
      if (!isSafeMarkdownHref(href)) {
        return <Fragment key={key}>{children}</Fragment>;
      }
      return (
        <a
          key={key}
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          className="font-medium text-blue-600 underline decoration-cozy-sage/60 underline-offset-2 hover:text-blue-700 dark:text-cozy-sage dark:hover:text-cozy-gold"
        >
          {children}
        </a>
      );
    }
    default:
      return <Fragment key={key}>{children}</Fragment>;
  }
}

export function RichTextView({
  content,
  emptyText,
  className = '',
}: RichTextViewProps) {
  const rendered = useMemo(() => {
    if (!content || isRichTextEmpty(content)) return null;
    if (!looksLikeRichHtml(content)) {
      return (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {content}
        </p>
      );
    }
    const clean = sanitizeRichHtml(content);
    const parser = new DOMParser();
    const doc = parser.parseFromString(clean, 'text/html');
    return Array.from(doc.body.childNodes).map((node, idx) =>
      domNodeToReact(node, `rt-${idx}`),
    );
  }, [content]);

  if (!rendered) {
    return (
      <p className={`text-sm text-slate-500 italic dark:text-slate-400 ${className}`}>
        {emptyText ?? ''}
      </p>
    );
  }

  return (
    <div data-testid="rich-text-view" className={`break-words ${className}`}>
      {rendered}
    </div>
  );
}
