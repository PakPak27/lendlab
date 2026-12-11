import { useEffect, useRef, type ReactNode } from 'react';

// NFR-10 (AC-S3-05): one modal wrapper for every confirmation dialog. When it opens, focus moves to the first
// control inside it; Tab and Shift+Tab stay inside; Esc closes it (unless an action is running); when it
// closes, focus goes back to the button that opened it. Markup and classes are the same Bootstrap modal as before.

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export default function Dialog({
  labelledBy,
  onClose,
  busy = false,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const isBusy = useRef(busy);
  close.current = onClose;
  isBusy.current = busy;

  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = ref.current;
    if (!dialog) return undefined;
    const focusables = () =>
      [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0);
    (focusables()[0] ?? dialog).focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!isBusy.current) close.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  return (
    <>
      <div ref={ref} className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
      <div className="modal-backdrop show" />
    </>
  );
}
