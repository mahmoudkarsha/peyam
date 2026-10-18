import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useToasts } from '@/stores/toasts';
import { Icon } from './Icon';

const COLORS = [
  '#1e40af',
  '#067647',
  '#b54708',
  '#b42318',
  '#2451d6',
  '#05603a',
  '#93370d',
  '#475467',
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}

function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length]!;
}

export function Avatar({
  name,
  src,
  size = 40,
  online,
  seed,
  icon,
}: {
  name: string;
  src?: string | null;
  size?: number;
  online?: boolean;
  seed?: string;
  icon?: ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(src) && failedSrc === src;
  const color = colorFor(seed ?? name);
  return (
    <div
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.38, background: `${color}22`, color }}
      title={name}
    >
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src ?? null)} />
      ) : (
        (icon ?? initials(name))
      )}
      {online && <span className="dot" />}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const { t } = useTranslation();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Spinner({ size = 22 }: { size?: number }) {
  return <div className="spinner" style={{ width: size, height: size }} />;
}

export function FullPageSpinner() {
  return (
    <div className="center" style={{ height: '100%' }}>
      <Spinner size={32} />
    </div>
  );
}

export function Toaster() {
  const toasts = useToasts((s) => s.toasts);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`} onClick={() => dismiss(t.id)}>
          <span className="toast-icon" aria-hidden>
            <Icon
              name={t.kind === 'success' ? 'check' : t.kind === 'error' ? 'alert' : 'bell'}
              size={12}
            />
          </span>
          <span>{t.text}</span>
          <Icon name="x" size={14} className="toast-close" />
        </div>
      ))}
    </div>
  );
}

export function Confirm({
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      {body && <div className="muted">{body}</div>}
      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button
          className={`btn${danger ? ' danger' : ''}`}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
              onClose();
            } finally {
              setBusy(false);
            }
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/** Human-readable error message for API / Better Auth errors. */
export function errorMessage(
  err: unknown,
  t: (k: string, o?: Record<string, unknown>) => string,
): string {
  const e = err as { code?: string; message?: string; status?: number };
  if (e?.code) {
    const key = `errors.${e.code}`;
    const translated = t(key);
    if (translated !== key) return translated;
  }
  if (e?.status === 0 || e?.message === 'Failed to fetch') return t('errors.NETWORK');
  return e?.message || t('errors.generic');
}
