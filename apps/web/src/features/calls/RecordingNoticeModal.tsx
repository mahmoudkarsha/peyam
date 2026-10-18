import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { errorMessage } from '@/components/ui';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';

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

  return createPortal(
    <div className="modal-backdrop recording-notice-backdrop">
      <div className="modal recording-notice" role="alertdialog" aria-modal="true" aria-labelledby="rec-notice-title" aria-describedby="rec-notice-body">
        <div className="modal-header">
          <h2 id="rec-notice-title" className="row">
            {notice.recordCalls ? <span className="rec-dot" aria-hidden /> : <Icon name="shield" size={18} />}
            {notice.recordCalls ? t('recordingNotice.onTitle') : t('recordingNotice.offTitle')}
          </h2>
        </div>
        <p id="rec-notice-body" className="muted">
          {notice.recordCalls ? t('recordingNotice.onBody', { org }) : t('recordingNotice.offBody', { org })}
        </p>
        <div className="modal-actions">
          <button className="btn" data-action="ack-recording-notice" disabled={busy} onClick={() => void confirm()} autoFocus>
            {t('recordingNotice.ack')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
