import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Locale } from '@messenger/shared';
import { setLocale, SUPPORTED } from '@/lib/i18n';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { i18n } = useTranslation();
  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="auth-brand">
          <img src="/icons/icon.svg" alt="" />
          Messenger
        </div>
        <h1 style={{ fontSize: 22 }}>{title}</h1>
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
    </div>
  );
}
