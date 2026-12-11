import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  headerSubtitle?: ReactNode;
  headerActions?: ReactNode;
  titleClassName?: string;
  disableEscape?: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  title,
  description,
  headerSubtitle,
  headerActions,
  titleClassName,
  disableEscape = false,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  useEffect(() => {
    if (!open || disableEscape) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, disableEscape, onClose]);

  if (!open) return null;

  const hasSubHeader = Boolean(description || headerSubtitle);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col ${maxWidthClass} rounded-2xl border border-cozy-sand bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900`}
      >
        <div
          className={`flex shrink-0 justify-between gap-4 border-b border-cozy-sand px-6 py-4 dark:border-slate-800 ${
            hasSubHeader ? 'items-start' : 'items-center'
          }`}
        >
          <div className="min-w-0 flex-1">
            <h2
              id="modal-title"
              className={
                titleClassName ??
                'text-base font-semibold text-cozy-forest dark:text-cozy-cream'
              }
            >
              {title}
            </h2>
            {headerSubtitle && <div className="mt-2">{headerSubtitle}</div>}
            {description && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {headerActions}
            {headerActions && (
              <span
                aria-hidden="true"
                className="mx-1 h-4 w-px bg-cozy-sand dark:bg-slate-700"
              />
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-cozy-sand/50 hover:text-cozy-forest dark:hover:bg-slate-800 dark:hover:text-cozy-cream"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}
