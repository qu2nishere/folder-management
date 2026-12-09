import { isSafeMarkdownHref } from '@shared/domain';

const DROP_WITH_CONTENT = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'noscript',
  'svg',
  'math',
  'meta',
  'link',
  'head',
  'title',
  'template',
]);

const ALLOWED_TAGS = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'strong',
  'em',
  'u',
  'del',
  'code',
  'pre',
  'blockquote',
  'ul',
  'ol',
  'li',
  'hr',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'a',
  'div',
]);

const TAG_NORMALIZATION: Record<string, string> = {
  b: 'strong',
  i: 'em',
  s: 'del',
  strike: 'del',
};

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function serializeSanitizedNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtmlText(node.textContent ?? '');
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as Element;
  const rawTag = el.tagName.toLowerCase();

  if (DROP_WITH_CONTENT.has(rawTag)) {
    return '';
  }

  const normalizedTag = TAG_NORMALIZATION[rawTag] ?? rawTag;
  const childrenHtml = Array.from(el.childNodes)
    .map((child) => serializeSanitizedNode(child))
    .join('');

  // Handle bold/italic encoded via inline CSS from Word / Google Docs / Notion / Web
  if (rawTag === 'span') {
    const style = (el.getAttribute('style') ?? '').toLowerCase();
    let wrapped = childrenHtml;
    const isBold =
      /font-weight\s*:\s*(bold|[6-9]00)/.test(style);
    const isItalic = /font-style\s*:\s*italic/.test(style);
    const isUnderline = /text-decoration[^;]*underline/.test(style);
    const isStrike = /text-decoration[^;]*line-through/.test(style);
    if (isStrike) wrapped = `<del>${wrapped}</del>`;
    if (isUnderline) wrapped = `<u>${wrapped}</u>`;
    if (isItalic) wrapped = `<em>${wrapped}</em>`;
    if (isBold) wrapped = `<strong>${wrapped}</strong>`;
    return wrapped;
  }

  if (!ALLOWED_TAGS.has(normalizedTag)) {
    return childrenHtml;
  }

  if (normalizedTag === 'br') return '<br />';
  if (normalizedTag === 'hr') return '<hr />';

  if (normalizedTag === 'a') {
    const href = (el.getAttribute('href') ?? '').trim();
    if (!isSafeMarkdownHref(href)) {
      return childrenHtml;
    }
    return `<a href="${escapeHtmlAttr(href)}">${childrenHtml}</a>`;
  }

  if (normalizedTag === 'td' || normalizedTag === 'th') {
    const attrs: string[] = [];
    const colspan = Number(el.getAttribute('colspan'));
    const rowspan = Number(el.getAttribute('rowspan'));
    if (Number.isInteger(colspan) && colspan > 1 && colspan <= 20) {
      attrs.push(`colspan="${colspan}"`);
    }
    if (Number.isInteger(rowspan) && rowspan > 1 && rowspan <= 50) {
      attrs.push(`rowspan="${rowspan}"`);
    }
    const attrStr = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
    return `<${normalizedTag}${attrStr}>${childrenHtml}</${normalizedTag}>`;
  }

  return `<${normalizedTag}>${childrenHtml}</${normalizedTag}>`;
}

export function sanitizeRichHtml(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim()) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  return Array.from(doc.body.childNodes)
    .map((node) => serializeSanitizedNode(node))
    .join('')
    .trim();
}

export function plainTextToSafeHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n');
  if (!normalized.trim()) return '';
  return normalized
    .split('\n\n')
    .map((para) => `<p>${escapeHtmlText(para).replace(/\n/g, '<br />')}</p>`)
    .join('');
}

const RICH_HTML_DETECT_RE =
  /<\/?(?:p|div|br|h[1-6]|strong|b|em|i|u|del|s|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|pre|code|hr|a)\b[^>]*>/i;

export function looksLikeRichHtml(value: string): boolean {
  return RICH_HTML_DETECT_RE.test(value);
}

export function toInitialEditorHtml(value: string | null | undefined): string {
  if (!value || !value.trim()) return '';
  if (looksLikeRichHtml(value)) {
    return sanitizeRichHtml(value);
  }
  return plainTextToSafeHtml(value);
}

export function isRichTextEmpty(value: string | null | undefined): boolean {
  if (!value || !value.trim()) return true;
  if (!looksLikeRichHtml(value)) return false;
  const parser = new DOMParser();
  const doc = parser.parseFromString(value, 'text/html');
  const text = (doc.body.textContent ?? '').replace(/\u00A0/g, ' ').trim();
  const hasVisualElement = Boolean(doc.body.querySelector('table, hr'));
  return text === '' && !hasVisualElement;
}
