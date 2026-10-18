import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { OrgSettings, OrgSummary } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Confirm, errorMessage } from '@/components/ui';
import { toast } from '@/stores/toasts';
import {
  ErrorState,
  Loading,
  PageHeader,
  PolicyFields,
  RecordingFields,
  settingsPatch,
  validCallParticipants,
  validRetention,
  validUploadMB,
  withDefaults,
} from '../admin/shared';
import { RecordingsBrowser } from '../recordings/RecordingsBrowser';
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
  const initial = withDefaults(org.settings);
  const [settings, setSettings] = useState<OrgSettings>(initial);
  const [confirmRecording, setConfirmRecording] = useState(false);
  const update = useUpdateOrg(org);

  // The platform admin may override every setting, recording included.
  const patch = settingsPatch(initial, settings, 'all');
  const dirty = name.trim() !== org.name || Object.keys(patch).length > 0;
  const validName = name.trim().length >= 2;
  const validUpload = validUploadMB(settings.maxUploadMB);
  const validCall = validCallParticipants(settings.maxCallParticipants);
  const validRet = validRetention(settings.recordingRetentionDays);
  const valid = validName && validUpload && validCall && validRet;
  const body = { ...(name.trim() !== org.name ? { name: name.trim() } : {}), ...patch };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || !valid) return;
    if (patch.recordCalls === true) setConfirmRecording(true);
    else update.mutate(body);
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
      <h2 style={{ fontSize: 16, margin: '18px 0 0' }}>{t('admin.recording.title')}</h2>
      <p className="hint">{t('platform.org.recordingOverride')}</p>
      <RecordingFields value={settings} onChange={(p) => setSettings((s) => ({ ...s, ...p }))} />
      {!valid && (
        <p className="error-text">
          {!validName
            ? t('platform.orgs.invalid.name')
            : !validUpload
              ? t('admin.settings.maxUploadInvalid')
              : !validCall
                ? t('admin.settings.maxCallParticipantsInvalid')
                : t('admin.recording.retentionInvalid')}
        </p>
      )}
      <div className="modal-actions">
        <button
          type="button"
          className="btn secondary"
          disabled={!dirty}
          onClick={() => {
            setName(org.name);
            setSettings(initial);
          }}
        >
          {t('common.discard')}
        </button>
        <button type="submit" className="btn" disabled={!dirty || !valid || update.isPending}>
          {t('common.save')}
        </button>
      </div>
      {confirmRecording && (
        <Confirm
          title={t('admin.recording.confirmTitle')}
          body={t('admin.recording.confirmBody')}
          confirmLabel={t('admin.recording.confirmButton')}
          onConfirm={() => update.mutateAsync(body).then(() => undefined, () => undefined)}
          onClose={() => setConfirmRecording(false)}
        />
      )}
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

/** Recordings of one org, opened by the platform admin (support and legal requests). */
function OrgRecordings({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="rec-platform-banner" role="note">
        <Icon name="shield" size={18} />
        <span>{t('platform.org.recordingsBanner')}</span>
      </div>
      <RecordingsBrowser scope={{ kind: 'platform', orgId }} />
    </>
  );
}

export function OrgDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const org = useOrg(id);
  const [tab, setTab] = useState<'settings' | 'recordings'>('settings');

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
          <div className="segmented adm-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'settings'} className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>
              {t('platform.org.tabSettings')}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'recordings'} className={tab === 'recordings' ? 'active' : ''} onClick={() => setTab('recordings')}>
              {t('platform.org.tabRecordings')}
            </button>
          </div>
          {tab === 'settings' ? (
            <>
              <OrgForm key={JSON.stringify([org.data.name, org.data.settings])} org={org.data} />
              <StatusSection org={org.data} />
            </>
          ) : (
            <OrgRecordings orgId={org.data.id} />
          )}
        </>
      )}
    </>
  );
}
