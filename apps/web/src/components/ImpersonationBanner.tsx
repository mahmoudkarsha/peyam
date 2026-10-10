import { useTranslation } from 'react-i18next';
import { authClient } from '@/lib/auth';
import { useSession } from '@/stores/session';

/** Shown while a platform admin acts as another user. */
export function ImpersonationBanner() {
  const { t } = useTranslation();
  const me = useSession((s) => s.me);
  if (!me?.impersonatedBy) return null;
  return (
    <div
      role="alert"
      style={{
        position: 'fixed',
        insetInline: 0,
        top: 0,
        zIndex: 90,
        display: 'flex',
        gap: 12,
        alignItems: 'center',
        justifyContent: 'center',
        padding: '6px 12px',
        background: 'var(--warning)',
        color: '#fff',
        fontWeight: 600,
      }}
    >
      {t('impersonation.banner', { name: me.user.name })}
      <button
        className="btn sm secondary"
        onClick={async () => {
          await authClient.admin.stopImpersonating();
          window.location.assign('/platform');
        }}
      >
        {t('impersonation.stop')}
      </button>
    </div>
  );
}
