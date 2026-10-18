import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Locale } from '@messenger/shared';
import { setLocale, SUPPORTED } from '@/lib/i18n';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const brand = (
    <div className="auth-brand">
      <img src="/icons/icon.svg" alt="" />
      Messenger
    </div>
  );
  return (
    <div className="auth-page">
      <aside className="auth-aside">
        {brand}
        <h2>{t('auth.tagline')}</h2>
        <p>{t('auth.taglineBody')}</p>
      </aside>
      <main className="auth-main">
        <div className="card auth-card">
          {brand}
          <h1>{title}</h1>
          {children}
          <div className="lang-switch">
            {SUPPORTED.map((l) => (
              <button
                key={l.code}
                className={`btn sm ${i18n.language === l.code ? '' : 'ghost'}`}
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
