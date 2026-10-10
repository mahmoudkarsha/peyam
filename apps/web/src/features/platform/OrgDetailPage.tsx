import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { OrgSettings, OrgSummary } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Confirm, errorMessage } from '@/components/ui';
import { toast } from '@/stores/toasts';
import { ErrorState, Loading, PageHeader, PolicyFields, validUploadMB } from '../admin/shared';
import { platformKeys, updateOrg, type UpdateOrgBody, useOrg } from './api';
import { DeleteOrgModal } from './DeleteOrgModal';

function useUpdateOrg(org: OrgSummary) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateOrgBody) => updateOrg(org.id, body),
    onSuccess: (data) => {
      qc.setQueryData(platformKeys.org(org.id), data);
      void qc.invalidateQueries({ queryKey: platformKeys.orgs });
      toast(t('platform.org.saved'), 'success');
    },
    onError: (err) => toast(errorMessage(err, t), 'error'),
  });
}

function OrgForm({ org }: { org: OrgSummary }) {
  const { t } = useTranslation();
  const [name, setName] = useState(org.name);
  const [settings, setSettings] = useState<OrgSettings>(org.settings);
  const update = useUpdateOrg(org);

  const settingsDirty = (Object.keys(org.settings) as (keyof OrgSettings)[]).some((k) => org.settings[k] !== settings[k]);
  const dirty = name.trim() !== org.name || settingsDirty;
  const valid = name.trim().length >= 2 && validUploadMB(settings.maxUploadMB);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || !valid) return;
    update.mutate({ ...(name.trim() !== org.name ? { name: name.trim() } : {}), ...settings });
  };

  return (
    <form className="card adm-section" onSubmit={submit}>
      <h2>{t('platform.org.general')}</h2>
      <div className="field" style={{ marginTop: 12 }}>
        <label htmlFor="org-detail-name">{t('platform.orgs.name')}</label>
        <input
          id="org-detail-name"
          className="input"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <h2 style={{ fontSize: 16, margin: '18px 0 0' }}>{t('admin.settings.policies')}</h2>
      <PolicyFields value={settings} onChange={(p) => setSettings((s) => ({ ...s, ...p }))} />
      {!valid && (
        <p className="error-text">
          {name.trim().length < 2 ? t('platform.orgs.invalid.name') : t('admin.settings.maxUploadInvalid')}
        </p>
      )}
      <div className="modal-actions">
        <button
          type="button"
          className="btn secondary"
          disabled={!dirty}
          onClick={() => {
            setName(org.name);
            setSettings(org.settings);
          }}
        >
          {t('common.discard')}
        </button>
        <button type="submit" className="btn" disabled={!dirty || !valid || update.isPending}>
          {t('common.save')}
        </button>
      </div>
    </form>
  );
}

function StatusSection({ org }: { org: OrgSummary }) {
  const { t } = useTranslation();
  const update = useUpdateOrg(org);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  return (
    <section className="card adm-section adm-danger">
      <h2 className="error-text">{t('admin.settings.dangerZone')}</h2>
      <div className="adm-danger-row" style={{ marginBottom: 16 }}>
        <div>
          <strong>{org.suspended ? t('platform.org.unsuspend') : t('platform.org.suspend')}</strong>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            {org.suspended ? t('platform.org.unsuspendHint') : t('platform.org.suspendHint')}
          </p>
        </div>
        <button
          className={org.suspended ? 'btn secondary' : 'btn danger'}
          disabled={update.isPending}
          onClick={() => (org.suspended ? update.mutate({ suspended: false }) : setConfirm(true))}
        >
          {org.suspended ? t('platform.org.unsuspend') : t('platform.org.suspend')}
        </button>
      </div>
      <div className="adm-danger-row">
        <div>
          <strong>{t('platform.org.delete')}</strong>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            {t('platform.org.deleteHint')}
          </p>
        </div>
        <button className="btn danger" onClick={() => setDeleting(true)}>
          <Icon name="trash" size={18} />
          {t('platform.org.delete')}
        </button>
      </div>
      {confirm && (
        <Confirm
          title={t('platform.org.suspendTitle', { name: org.name })}
          body={t('platform.org.suspendBody')}
          confirmLabel={t('platform.org.suspend')}
          danger
          onConfirm={() => update.mutateAsync({ suspended: true }).then(() => undefined, () => undefined)}
          onClose={() => setConfirm(false)}
        />
      )}
      {deleting && (
        <DeleteOrgModal org={org} onClose={() => setDeleting(false)} onDeleted={() => navigate('/platform/orgs')} />
      )}
    </section>
  );
}

export function OrgDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const org = useOrg(id);

  return (
    <>
      <PageHeader
        title={
          <span className="row">
            <Link to="/platform/orgs" className="icon-btn" aria-label={t('common.back')} title={t('common.back')}>
              <Icon name="back" className="flip-rtl" />
            </Link>
            <span className="truncate">{org.data?.name ?? t('platform.org.title')}</span>
          </span>
        }
      >
        {org.data && (
          <span className={org.data.suspended ? 'pill bad' : 'pill ok'}>
            {org.data.suspended ? t('platform.orgs.suspended') : t('platform.orgs.active')}
          </span>
        )}
      </PageHeader>
      {org.isPending ? (
        <Loading />
      ) : org.isError ? (
        <ErrorState error={org.error} onRetry={() => void org.refetch()} />
      ) : (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            <span dir="ltr">{org.data.slug}</span> · {t('platform.orgs.memberCount', { count: org.data.memberCount })} ·{' '}
            {t('platform.org.createdOn', { date: dayjs(org.data.createdAt).format('YYYY-MM-DD') })}
          </p>
          <OrgForm key={JSON.stringify([org.data.name, org.data.settings])} org={org.data} />
          <StatusSection org={org.data} />
        </>
      )}
    </>
  );
}
