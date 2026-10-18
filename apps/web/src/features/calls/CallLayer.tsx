import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '@/components/ui';
import { useCall } from '@/stores/calls';
import { toast } from '@/stores/toasts';
import { CallOverlay, IncomingCall, PreJoinNotice } from './CallOverlay';
import { GroupCallView } from './GroupCallView';

/** Picks the call UI for the current state and surfaces why a call ended. Mounted once by ChatPage. */
export function CallLayer() {
  const { t } = useTranslation();
  const status = useCall((s) => s.status);
  const isGroup = useCall((s) => s.isGroup);
  const lastEnded = useCall((s) => s.lastEnded);

  useEffect(() => {
    if (!lastEnded || Date.now() - lastEnded.at > 3000) return;
    const r = lastEnded.reason;
    if (r === 'ended') return;
    if (r === 'error') {
      const text = lastEnded.code ? errorMessage({ code: lastEnded.code, message: lastEnded.message }, t) : (lastEnded.message ?? t('call.failed'));
      toast(text, 'error');
      return;
    }
    toast(t(`call.ended.${r}`), r === 'removed' ? 'error' : 'info');
  }, [lastEnded, t]);

  if (status === 'idle') return null;
  if (status === 'incoming') return <IncomingCall />;
  if (status === 'prejoin') return <PreJoinNotice />;
  return isGroup ? <GroupCallView /> : <CallOverlay />;
}
