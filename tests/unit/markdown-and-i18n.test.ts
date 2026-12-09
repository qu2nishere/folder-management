import { describe, expect, it } from 'vitest';
import {
  isSafeMarkdownHref,
  markdownToSafeHtml,
  parseMarkdownBlocks,
  parseMarkdownInline,
} from '@shared/domain';
import {
  createProjectSchema,
  createTaskSchema,
  updateSettingsSchema,
} from '@shared/schemas';

describe('Markdown Parser & Safe Rendering Domain', () => {
  it('parses headings, checklists, fenced code blocks, blockquotes, and tables', () => {
    const md = [
      '# Project Architecture',
      '',
      'Intro with **bold**, *italic*, and `inlineCode`.',
      '',
      '- [x] Completed step',
      '- [ ] Pending step',
      '',
      '> Important architectural note',
      '',
      '```ts',
      'const level = 12;',
      '```',
      '',
      '| Layer | Role |',
      '| --- | --- |',
      '| Main | SQLite & IPC |',
      '| Renderer | React UI |',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual([
      'heading',
      'paragraph',
      'list',
      'blockquote',
      'code',
      'table',
    ]);

    const heading = blocks[0];
    expect(heading.type === 'heading' && heading.level === 1 && heading.text).toBe(
      'Project Architecture',
    );

    const list = blocks[2];
    expect(list.type === 'list' && list.items[0].checked).toBe(true);
    expect(list.type === 'list' && list.items[1].checked).toBe(false);

    const code = blocks[4];
    expect(
      code.type === 'code' &&
        code.language === 'ts' &&
        code.content === 'const level = 12;',
    ).toBe(true);

    const table = blocks[5];
    expect(table.type === 'table' && table.headers).toEqual(['Layer', 'Role']);
    expect(table.type === 'table' && table.rows).toHaveLength(2);
  });

  it('allows http/https links and strips unsafe schemes in inline markdown', () => {
    expect(isSafeMarkdownHref('https://example.com/docs')).toBe(true);
    expect(isSafeMarkdownHref('http://localhost:5173')).toBe(true);
    expect(isSafeMarkdownHref('javascript:alert(1)')).toBe(false);
    expect(isSafeMarkdownHref('file:///C:/Windows/win.ini')).toBe(false);

    const tokens = parseMarkdownInline(
      'Visit [Docs](https://example.com) and [Bad](javascript:alert(1))',
    );
    expect(tokens.some((t) => t.type === 'link' && t.href === 'https://example.com')).toBe(
      true,
    );
    expect(tokens.some((t) => t.type === 'link' && t.href.includes('javascript'))).toBe(
      false,
    );
  });

  it('preserves Markdown indentation and supports large .md documents in project & task schemas', () => {
    const largeMd = `# Big Spec\n\n  - Indented item\n\n${'a'.repeat(6000)}`;
    const parsedProject = createProjectSchema.parse({
      name: 'Markdown Project',
      description: largeMd,
    });
    expect(parsedProject.description).toBe(largeMd);

    const parsedTask = createTaskSchema.parse({
      title: 'Markdown Task',
      description: '  - Keep leading spaces\n    - Nested item',
    });
    expect(parsedTask.description).toBe(
      '  - Keep leading spaces\n    - Nested item',
    );
  });

  it('converts Markdown files to escaped safe HTML (headings, bold, tables, checklists) and neutralizes script tags', () => {
    const md = [
      '# Spec <script>alert(1)</script>',
      '',
      'Normal **bold** and `code`.',
      '',
      '- [x] Done item',
      '',
      '| Col A | Col B |',
      '| --- | --- |',
      '| One | Two |',
    ].join('\n');

    const html = markdownToSafeHtml(md);
    expect(html).toContain('<h1>Spec &lt;script&gt;alert(1)&lt;/script&gt;</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<code>code</code>');
    expect(html).toContain('<li>☑ Done item</li>');
    expect(html).toContain('<table><thead><tr><th>Col A</th><th>Col B</th></tr></thead><tbody><tr><td>One</td><td>Two</td></tr></tbody></table>');
    expect(html).not.toContain('<script>');
  });

  it('validates language setting values (vi | en)', () => {
    expect(updateSettingsSchema.parse({ language: 'vi' }).language).toBe('vi');
    expect(updateSettingsSchema.parse({ language: 'en' }).language).toBe('en');
    expect(() =>
      updateSettingsSchema.parse({ language: 'fr' as unknown as 'vi' }),
    ).toThrow();
  });
});
