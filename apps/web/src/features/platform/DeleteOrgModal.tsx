import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { OrgSummary } from '@messenger/shared';
import { errorMessage, Modal } from '@/components/ui';
import { api } from '@/lib/api';
import { toast } from '@/stores/toasts';
import { platformKeys } from './api';

export function DeleteOrgModal({
  org,
  onClose,
  onDeleted,
}: {
  org: OrgSummary;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await api(`/platform/orgs/${encodeURIComponent(org.id)}`, { method: 'DELETE' });
      qc.removeQueries({ queryKey: platformKeys.org(org.id) });
      void qc.invalidateQueries({ queryKey: platformKeys.orgs });
      void qc.invalidateQueries({ queryKey: platformKeys.stats });
      toast(t('platform.org.deleted', { name: org.name }), 'success');
      onClose();
      onDeleted();
    } catch (err) {
      setError(errorMessage(err, t));
      setBusy(false);
    }
  };

  return (
    <Modal title={t('platform.org.deleteTitle', { name: org.name })} onClose={onClose}>
      <p className="muted">{t('platform.org.deleteBody')}</p>
      <div className="field">
        <label htmlFor="delete-org-slug">
          <Trans
            i18nKey="platform.org.deleteTypeSlug"
            values={{ slug: org.slug }}
            components={{ code: <code dir="ltr" /> }}
          />
        </label>
        <input
          id="delete-org-slug"
          className="input"
          dir="ltr"
          autoComplete="off"
          value={typed}
          autoFocus
          onChange={(e) => setTyped(e.target.value)}
        />
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button className="btn danger" disabled={busy || typed.trim() !== org.slug} onClick={() => void remove()}>
          {t('platform.org.deleteConfirm')}
        </button>
      </div>
    </Modal>
  );
}
