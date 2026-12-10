import { ShieldCheckIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { RecDot } from './media';

/**
 * Org-wide call-recording notice. The member must acknowledge it: no close button, no Escape,
 * no backdrop click. Shown on org:recording-notice and when GET /me carries recordingNotice.
 */
export function RecordingNoticeModal() {
  const { t } = useTranslation();
  const notice = useSession((s) => s.recordingNotice);
  const org = useSession((s) => s.me?.active?.org?.name ?? '');
  const ack = useSession((s) => s.ackRecordingNotice);
  const [busy, setBusy] = useState(false);
  if (!notice) return null;

  const confirm = async () => {
    setBusy(true);
    try {
      await ack();
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    // Only the acknowledge button closes it.
    <AlertDialog open>
      <AlertDialogContent onEscapeKeyDown={(e) => e.preventDefault()} data-testid="recording-notice">
        <AlertDialogHeader>
          <AlertDialogMedia className={notice.recordCalls ? 'bg-red-500/10' : 'bg-primary/10 text-primary'}>
            {notice.recordCalls ? <RecDot className="size-3.5" /> : <ShieldCheckIcon />}
          </AlertDialogMedia>
          <AlertDialogTitle>{notice.recordCalls ? t('recordingNotice.onTitle') : t('recordingNotice.offTitle')}</AlertDialogTitle>
          <AlertDialogDescription>
            {notice.recordCalls ? t('recordingNotice.onBody', { org }) : t('recordingNotice.offBody', { org })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button data-action="ack-recording-notice" disabled={busy} onClick={() => void confirm()} autoFocus>
            {busy && <Spinner />}
            {t('recordingNotice.ack')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
