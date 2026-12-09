import {
  useEffect,
  useRef,
  type ChangeEvent,
  type ClipboardEvent,
} from 'react';
import {
  Bold,
  FileUp,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Table,
  Underline,
} from 'lucide-react';
import { markdownToSafeHtml } from '@shared/domain';
import {
  isRichTextEmpty,
  plainTextToSafeHtml,
  sanitizeRichHtml,
  toInitialEditorHtml,
} from '@renderer/lib/richText';

interface RichTextEditorProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  minHeightClass?: string;
  importMdLabel?: string;
  hintText?: string;
}

function insertHtmlAtSelection(container: HTMLElement, safeHtml: string) {
  container.focus();
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || !container.contains(selection.anchorNode)) {
    const range = document.createRange();
    range.selectNodeContents(container);
    range.collapse(false);
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  const activeSel = window.getSelection();
  if (!activeSel || activeSel.rangeCount === 0) return;

  const range = activeSel.getRangeAt(0);
  range.deleteContents();

  const temp = document.createElement('div');
  temp.innerHTML = safeHtml;
  const fragment = document.createDocumentFragment();
  let lastNode: Node | null = null;
  while (temp.firstChild) {
    lastNode = fragment.appendChild(temp.firstChild);
  }
  range.insertNode(fragment);

  if (lastNode) {
    const afterRange = document.createRange();
    afterRange.setStartAfter(lastNode);
    afterRange.collapse(true);
    activeSel.removeAllRanges();
    activeSel.addRange(afterRange);
  }
}

export function RichTextEditor({
  id,
  label,
  value,
  onChange,
  placeholder,
  minHeightClass = 'min-h-[240px]',
  importMdLabel = 'Thêm tệp .md',
  hintText = 'Dán trực tiếp văn bản có định dạng (bảng, in đậm, danh sách...) để giữ nguyên bố cục, hoặc dùng nút "Thêm tệp .md" để nhập nội dung Markdown.',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastEmittedRef = useRef<string>('');

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastEmittedRef.current) return;
    const html = toInitialEditorHtml(value);
    el.innerHTML = html;
    lastEmittedRef.current = value;
  }, [value]);

  function emitCurrentContent() {
    const el = editorRef.current;
    if (!el) return;
    const cleaned = sanitizeRichHtml(el.innerHTML);
    const next = isRichTextEmpty(cleaned) ? '' : cleaned;
    lastEmittedRef.current = next;
    onChange(next);
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    const el = editorRef.current;
    if (!el) return;

    const htmlData = event.clipboardData.getData('text/html');
    const plainData = event.clipboardData.getData('text/plain');

    event.preventDefault();
    if (htmlData && htmlData.trim()) {
      const cleaned = sanitizeRichHtml(htmlData);
      if (cleaned) {
        insertHtmlAtSelection(el, cleaned);
        emitCurrentContent();
        return;
      }
    }

    if (plainData) {
      insertHtmlAtSelection(el, plainTextToSafeHtml(plainData));
      emitCurrentContent();
    }
  }

  function runFormatCommand(command: string, commandValue?: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, commandValue);
    emitCurrentContent();
  }

  function handleInsertTable() {
    const el = editorRef.current;
    if (!el) return;
    const starterTable =
      '<table><thead><tr><th>Cột 1</th><th>Cột 2</th><th>Cột 3</th></tr></thead><tbody><tr><td>Nội dung</td><td>Nội dung</td><td>Nội dung</td></tr></tbody></table><p><br /></p>';
    insertHtmlAtSelection(el, starterTable);
    emitCurrentContent();
  }

  async function handleImportMarkdownFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const el = editorRef.current;
    if (!el) return;

    const rawText = await file.text();
    const convertedHtml = sanitizeRichHtml(markdownToSafeHtml(rawText));
    if (!convertedHtml) return;

    insertHtmlAtSelection(el, convertedHtml);
    emitCurrentContent();
  }

  const toolBtnClass =
    'inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition hover:bg-cozy-sand/60 hover:text-cozy-forest dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-cozy-cream';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor={id}
          onClick={() => editorRef.current?.focus()}
          className="cursor-pointer text-xs font-semibold text-cozy-forest dark:text-slate-200"
        >
          {label}
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-0.5 rounded-xl border border-cozy-sand bg-cozy-cream/70 p-0.5 dark:border-slate-700 dark:bg-slate-950">
            <button
              type="button"
              title="In đậm (Ctrl+B)"
              aria-label="In đậm"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runFormatCommand('bold')}
              className={toolBtnClass}
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="In nghiêng (Ctrl+I)"
              aria-label="In nghiêng"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runFormatCommand('italic')}
              className={toolBtnClass}
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Gạch chân (Ctrl+U)"
              aria-label="Gạch chân"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runFormatCommand('underline')}
              className={toolBtnClass}
            >
              <Underline className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Tiêu đề"
              aria-label="Tiêu đề"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runFormatCommand('formatBlock', 'h2')}
              className={toolBtnClass}
            >
              <Heading2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Danh sách chấm"
              aria-label="Danh sách chấm"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runFormatCommand('insertUnorderedList')}
              className={toolBtnClass}
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Danh sách số"
              aria-label="Danh sách số"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => runFormatCommand('insertOrderedList')}
              className={toolBtnClass}
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Chèn bảng"
              aria-label="Chèn bảng"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleInsertTable}
              className={toolBtnClass}
            >
              <Table className="h-3.5 w-3.5" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,text/markdown,text/plain"
            data-testid="import-md-file-input"
            onChange={(e) => void handleImportMarkdownFile(e)}
            className="hidden"
          />
          <button
            type="button"
            data-testid="import-md-file-btn"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cozy-gold/50 bg-cozy-gold/15 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-cozy-gold/25 dark:border-cozy-gold/35 dark:text-cozy-gold"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span>{importMdLabel}</span>
          </button>
        </div>
      </div>

      <div
        id={id}
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={emitCurrentContent}
        onBlur={emitCurrentContent}
        onPaste={handlePaste}
        className={`cozy-rich-editor ${minHeightClass} max-h-[460px] w-full overflow-y-auto rounded-xl border border-cozy-sand bg-white p-4 text-sm leading-relaxed text-cozy-forest focus:border-cozy-sage focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-cozy-cream`}
      />

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {hintText}
      </p>
    </div>
  );
}
