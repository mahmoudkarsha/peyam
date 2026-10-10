import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CreateOrgBody, type OrgSummary } from '@messenger/shared';
import { errorMessage, Modal } from '@/components/ui';
import { api } from '@/lib/api';
import { toast } from '@/stores/toasts';
import { platformKeys, slugify } from './api';

export function CreateOrgModal({ onClose, onCreated }: { onClose: () => void; onCreated: (org: OrgSummary) => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: (body: CreateOrgBody) => api<OrgSummary>('/platform/orgs', { method: 'POST', body }),
    onSuccess: (org) => {
      toast(t('platform.orgs.created', { name: org.name, email: ownerEmail.trim() }), 'success');
      void qc.invalidateQueries({ queryKey: platformKeys.orgs });
      void qc.invalidateQueries({ queryKey: platformKeys.stats });
      onCreated(org);
    },
    onError: (err) => setError(errorMessage(err, t)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = CreateOrgBody.safeParse({ name, slug, ownerEmail: ownerEmail.trim(), ownerName });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(t(`platform.orgs.invalid.${typeof field === 'string' ? field : 'generic'}`));
      return;
    }
    setError(null);
    create.mutate(parsed.data);
  };

  return (
    <Modal title={t('platform.orgs.create')} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="org-name">{t('platform.orgs.name')}</label>
          <input
            id="org-name"
            className="input"
            value={name}
            autoFocus
            maxLength={80}
            onChange={(e) => {
              setName(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="org-slug">{t('platform.orgs.slug')}</label>
          <input
            id="org-slug"
            className="input"
            dir="ltr"
            value={slug}
            maxLength={48}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
            }}
            required
          />
          <span className="hint">{t('platform.orgs.slugHint')}</span>
        </div>
        <div className="field">
          <label htmlFor="org-owner-name">{t('platform.orgs.ownerName')}</label>
          <input
            id="org-owner-name"
            className="input"
            value={ownerName}
            maxLength={80}
            onChange={(e) => setOwnerName(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="org-owner-email">{t('platform.orgs.ownerEmail')}</label>
          <input
            id="org-owner-email"
            className="input"
            type="email"
            dir="ltr"
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            required
          />
          <span className="hint">{t('platform.orgs.ownerHint')}</span>
        </div>
        {error && <p className="error-text">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn" disabled={create.isPending}>
            {t('common.create')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
