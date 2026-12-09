export interface MarkdownListItem {
  text: string;
  indent: number;
  checked: boolean | null;
}

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'code'; language: string; content: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'hr' }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'list'; ordered: boolean; items: MarkdownListItem[] }
  | { type: 'paragraph'; lines: string[] };

export type MarkdownInlineToken =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'strike'; value: string }
  | { type: 'link'; label: string; href: string };

const HEADING_RE = /^(#{1,6})\s+(.*)$/;
const FENCE_RE = /^```([a-zA-Z0-9_+-]*)\s*$/;
const HR_RE = /^(?:-\s*){3,}$|^(?:\*\s*){3,}$|^(?:_\s*){3,}$/;
const UNORDERED_ITEM_RE = /^(\s*)[-*+]\s+(.*)$/;
const ORDERED_ITEM_RE = /^(\s*)\d+[.)]\s+(.*)$/;
const CHECKLIST_RE = /^\[( |x|X)\]\s+(.*)$/;
const TABLE_SEP_RE = /^\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/;

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

export function isSafeMarkdownHref(rawHref: string): boolean {
  try {
    const parsed = new URL(rawHref.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseMarkdownBlocks(source: string): MarkdownBlock[] {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = trimmed.match(FENCE_RE);
    if (fenceMatch) {
      const language = fenceMatch[1] ?? '';
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // consume closing ```
      blocks.push({ type: 'code', language, content: codeLines.join('\n') });
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(HEADING_RE);
    if (headingMatch) {
      const level = Math.min(6, headingMatch[1].length) as 1 | 2 | 3 | 4 | 5 | 6;
      blocks.push({ type: 'heading', level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    // Horizontal rule
    if (HR_RE.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Table (header line + separator line)
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      TABLE_SEP_RE.test(lines[i + 1].trim())
    ) {
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        lines[i].includes('|')
      ) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Unordered or ordered list
    const unorderedMatch = line.match(UNORDERED_ITEM_RE);
    const orderedMatch = line.match(ORDERED_ITEM_RE);
    if (unorderedMatch || orderedMatch) {
      const ordered = Boolean(orderedMatch);
      const itemRegex = ordered ? ORDERED_ITEM_RE : UNORDERED_ITEM_RE;
      const items: MarkdownListItem[] = [];
      while (i < lines.length) {
        const match = lines[i].match(itemRegex);
        if (!match) break;
        const indentSpaces = match[1].replace(/\t/g, '  ').length;
        const indent = Math.min(3, Math.floor(indentSpaces / 2));
        let text = match[2];
        let checked: boolean | null = null;
        if (!ordered) {
          const checkMatch = text.match(CHECKLIST_RE);
          if (checkMatch) {
            checked = checkMatch[1].toLowerCase() === 'x';
            text = checkMatch[2];
          }
        }
        items.push({ text, indent, checked });
        i += 1;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Paragraph (gather consecutive plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const current = lines[i];
      const currentTrimmed = current.trim();
      if (
        currentTrimmed === '' ||
        FENCE_RE.test(currentTrimmed) ||
        HEADING_RE.test(currentTrimmed) ||
        HR_RE.test(currentTrimmed) ||
        currentTrimmed.startsWith('>') ||
        UNORDERED_ITEM_RE.test(current) ||
        ORDERED_ITEM_RE.test(current) ||
        (current.includes('|') &&
          i + 1 < lines.length &&
          TABLE_SEP_RE.test(lines[i + 1].trim()))
      ) {
        break;
      }
      paraLines.push(current);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paraLines });
    }
  }

  return blocks;
}

const INLINE_RE =
  /(`[^`]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*|_[^_\n]+_|\[[^\]\n]+\]\([^)\n]+\))/g;

export function parseMarkdownInline(text: string): MarkdownInlineToken[] {
  const tokens: MarkdownInlineToken[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_RE)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, idx) });
    }
    const raw = match[0];

    if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) });
    } else if (
      (raw.startsWith('**') && raw.endsWith('**')) ||
      (raw.startsWith('__') && raw.endsWith('__'))
    ) {
      tokens.push({ type: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('~~') && raw.endsWith('~~')) {
      tokens.push({ type: 'strike', value: raw.slice(2, -2) });
    } else if (
      (raw.startsWith('*') && raw.endsWith('*')) ||
      (raw.startsWith('_') && raw.endsWith('_'))
    ) {
      tokens.push({ type: 'italic', value: raw.slice(1, -1) });
    } else if (raw.startsWith('[')) {
      const sep = raw.indexOf('](');
      const label = raw.slice(1, sep);
      const href = raw.slice(sep + 2, -1).trim();
      if (isSafeMarkdownHref(href)) {
        tokens.push({ type: 'link', label, href });
      } else {
        tokens.push({ type: 'text', value: label });
      }
    } else {
      tokens.push({ type: 'text', value: raw });
    }

    lastIndex = idx + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return tokens;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInlineToSafeHtml(text: string): string {
  return parseMarkdownInline(text)
    .map((token) => {
      switch (token.type) {
        case 'code':
          return `<code>${escapeHtml(token.value)}</code>`;
        case 'bold':
          return `<strong>${escapeHtml(token.value)}</strong>`;
        case 'italic':
          return `<em>${escapeHtml(token.value)}</em>`;
        case 'strike':
          return `<del>${escapeHtml(token.value)}</del>`;
        case 'link':
          return `<a href="${escapeHtml(token.href)}">${escapeHtml(token.label)}</a>`;
        default:
          return escapeHtml(token.value);
      }
    })
    .join('');
}

/**
 * Converts a Markdown document into strictly escaped, allowlisted rich HTML
 * suitable for inserting into the WYSIWYG description editor.
 */
export function markdownToSafeHtml(source: string): string {
  const blocks = parseMarkdownBlocks(source);
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'heading':
          return `<h${block.level}>${renderInlineToSafeHtml(block.text)}</h${block.level}>`;
        case 'code':
          return `<pre><code>${escapeHtml(block.content)}</code></pre>`;
        case 'blockquote':
          return `<blockquote>${block.lines.map((l) => `<p>${renderInlineToSafeHtml(l)}</p>`).join('')}</blockquote>`;
        case 'hr':
          return '<hr />';
        case 'table': {
          const head = block.headers
            .map((h) => `<th>${renderInlineToSafeHtml(h)}</th>`)
            .join('');
          const body = block.rows
            .map(
              (row) =>
                `<tr>${row.map((c) => `<td>${renderInlineToSafeHtml(c)}</td>`).join('')}</tr>`,
            )
            .join('');
          return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
        }
        case 'list': {
          const tag = block.ordered ? 'ol' : 'ul';
          const items = block.items
            .map((item) => {
              const prefix =
                item.checked === true
                  ? '☑ '
                  : item.checked === false
                    ? '☐ '
                    : '';
              return `<li>${prefix}${renderInlineToSafeHtml(item.text)}</li>`;
            })
            .join('');
          return `<${tag}>${items}</${tag}>`;
        }
        case 'paragraph':
          return `<p>${block.lines.map((l) => renderInlineToSafeHtml(l)).join('<br />')}</p>`;
      }
    })
    .join('');
}
