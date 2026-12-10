import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import type { Locale } from '@messenger/shared';
import { setLocale, SUPPORTED } from '@/lib/i18n';

function Brand({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5 text-lg font-semibold', className)}>
      <img src="/icons/icon.svg" alt="" className="size-8 rounded-lg" />
      Messenger
    </div>
  );
}

/** Decorative chat preview on the brand panel. */
function PreviewBubbles() {
  const { t } = useTranslation();
  return (
    <div className="mt-10 flex max-w-sm flex-col gap-2 opacity-90" aria-hidden>
      <div className="w-fit max-w-[80%] rounded-2xl rounded-ss-md bg-white/15 px-3.5 py-2 text-sm backdrop-blur">👋 {t('auth.previewHello')}</div>
      <div className="ms-auto w-fit max-w-[80%] rounded-2xl rounded-se-md bg-white px-3.5 py-2 text-sm text-primary shadow-lg">{t('auth.previewReply')}</div>
      <div className="flex w-fit items-center gap-2 rounded-2xl rounded-ss-md bg-white/15 px-3 py-2 backdrop-blur">
        <span className="grid size-7 place-items-center rounded-full bg-white text-[10px] text-primary">▶</span>
        <span className="flex h-5 items-center gap-[3px]">
          {[6, 12, 18, 9, 15, 20, 11, 7, 14, 18, 10, 6, 12, 16, 8].map((h, i) => (
            <span key={i} className="w-[3px] rounded-full bg-white/80" style={{ height: h }} />
          ))}
        </span>
        <span className="text-xs text-white/80">0:12</span>
      </div>
    </div>
  );
}

export function AuthLayout({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="grid h-full min-h-dvh overflow-y-auto lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-primary p-12 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute -end-32 -top-32 size-[28rem] rounded-full bg-white/10 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -start-24 bottom-0 size-80 rounded-full bg-black/20 blur-3xl" />
        <Brand className="relative" />
        <div className="relative">
          <h2 className="max-w-md text-4xl leading-tight font-semibold tracking-tight">{t('auth.tagline')}</h2>
          <p className="mt-4 max-w-md text-primary-foreground/80">{t('auth.taglineBody')}</p>
          <PreviewBubbles />
        </div>
        <div />
      </aside>
      <main className="flex flex-col items-center justify-center bg-background p-6 sm:p-10">
        <div className="w-full max-w-sm" data-testid="auth-card">
          <Brand className="mb-8 lg:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>}
          <div className="mt-6">{children}</div>
          <div className="mt-10 flex flex-wrap justify-center gap-1" aria-label={t('profile.language')}>
            {SUPPORTED.map((l) => (
              <button
                key={l.code}
                type="button"
                className={cn(
                  'rounded-full px-3 py-1 text-xs transition-colors',
                  i18n.language === l.code ? 'bg-primary/10 font-semibold text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
                onClick={() => setLocale(l.code as Locale)}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

/** Inline error/notice in auth forms. */
export function AuthAlert({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' | 'success' }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'mb-4 rounded-lg px-3 py-2 text-sm',
        tone === 'error' && 'bg-destructive/10 text-destructive',
        tone === 'info' && 'bg-muted text-foreground',
        tone === 'success' && 'bg-success/10 text-success',
      )}
    >
      {children}
    </div>
  );
}
