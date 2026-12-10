import { UserRoundCogIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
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
      className="z-50 flex shrink-0 items-center justify-center gap-3 bg-warning px-3 py-1.5 text-sm font-semibold text-black"
    >
      <UserRoundCogIcon className="size-4" />
      {t('impersonation.banner', { name: me.user.name })}
      <Button
        size="sm"
        variant="outline"
        className="border-black/20 bg-white/70 text-black hover:bg-white"
        onClick={async () => {
          await authClient.admin.stopImpersonating();
          window.location.assign('/platform');
        }}
      >
        {t('impersonation.stop')}
      </Button>
    </div>
  );
}
