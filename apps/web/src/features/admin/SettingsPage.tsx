import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OrgSettings, UpdateOrgSettingsBody } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Confirm, errorMessage } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { adminKeys, useOrgSettings } from './api';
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
} from './shared';

function useSaveSettings() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateOrgSettingsBody) => api<OrgSettings>('/org/settings', { method: 'PATCH', body }),
    onSuccess: (data) => {
      qc.setQueryData(adminKeys.settings, data);
      toast(t('admin.settings.saved'), 'success');
      void useSession.getState().load();
    },
    onError: (err) => toast(errorMessage(err, t), 'error'),
  });
}

function SettingsForm({ initial, readOnly }: { initial: OrgSettings; readOnly: boolean }) {
  const { t } = useTranslation();
  const [value, setValue] = useState<OrgSettings>(initial);
  const patch = settingsPatch(initial, value, 'policies');
  const dirty = Object.keys(patch).length > 0;
  const validUpload = validUploadMB(value.maxUploadMB);
  const validCall = validCallParticipants(value.maxCallParticipants);
  const valid = validUpload && validCall;
  const save = useSaveSettings();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!readOnly && valid && dirty) save.mutate(patch);
  };

  return (
    <form className="card adm-section" onSubmit={submit}>
      <h2>{t('admin.settings.policies')}</h2>
      {readOnly && (
        <p className="hint row">
          <Icon name="shield" size={16} />
          {t('admin.settings.ownerOnly')}
        </p>
      )}
      <PolicyFields value={value} disabled={readOnly} onChange={(p) => setValue((v) => ({ ...v, ...p }))} />
      {!validUpload && <p className="error-text">{t('admin.settings.maxUploadInvalid')}</p>}
      {!validCall && <p className="error-text">{t('admin.settings.maxCallParticipantsInvalid')}</p>}
      {!readOnly && (
        <div className="modal-actions">
          <button type="button" className="btn secondary" disabled={!dirty} onClick={() => setValue(initial)}>
            {t('common.discard')}
          </button>
          <button type="submit" className="btn" disabled={!dirty || !valid || save.isPending}>
            {t('common.save')}
          </button>
        </div>
      )}
    </form>
  );
}

/** Owner only: automatic call recording and retention. */
function RecordingSection({ initial }: { initial: OrgSettings }) {
  const { t } = useTranslation();
  const [value, setValue] = useState<OrgSettings>(initial);
  const [confirmOn, setConfirmOn] = useState(false);
  const patch = settingsPatch(initial, value, 'recording');
  const dirty = Object.keys(patch).length > 0;
  const valid = validRetention(value.recordingRetentionDays);
  const save = useSaveSettings();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!dirty || !valid) return;
    // Turning recording on alerts every member: confirm first.
    if (patch.recordCalls === true) setConfirmOn(true);
    else save.mutate(patch);
  };

  return (
    <form className="card adm-section" onSubmit={submit} data-section="recording">
      <h2 className="row">
        <Icon name="film" size={18} />
        {t('admin.recording.title')}
      </h2>
      <p className="hint row">
        <Icon name="shield" size={16} />
        {t('admin.recording.ownerOnly')}
      </p>
      {initial.recordCalls && initial.recordCallsChangedAt && (
        <p className="hint">{t('admin.recording.onSince', { date: new Date(initial.recordCallsChangedAt).toLocaleString() })}</p>
      )}
      <RecordingFields value={value} onChange={(p) => setValue((v) => ({ ...v, ...p }))} />
      {!valid && <p className="error-text">{t('admin.recording.retentionInvalid')}</p>}
      <div className="modal-actions">
        <button type="button" className="btn secondary" disabled={!dirty} onClick={() => setValue(initial)}>
          {t('common.discard')}
        </button>
        <button type="submit" className="btn" disabled={!dirty || !valid || save.isPending}>
          {t('common.save')}
        </button>
      </div>
      {confirmOn && (
        <Confirm
          title={t('admin.recording.confirmTitle')}
          body={t('admin.recording.confirmBody')}
          confirmLabel={t('admin.recording.confirmButton')}
          onConfirm={() => save.mutateAsync(patch).then(() => undefined, () => undefined)}
          onClose={() => setConfirmOn(false)}
        />
      )}
    </form>
  );
}

function DataExport() {
  const { t } = useTranslation();
  return (
    <section className="card adm-section">
      <h2>{t('admin.settings.exportTitle')}</h2>
      <div className="adm-danger-row">
        <p className="hint" style={{ margin: 0 }}>{t('admin.settings.exportHint')}</p>
        <a className="btn secondary" href="/api/org/export" download>
          <Icon name="download" size={18} />
          {t('admin.settings.exportButton')}
        </a>
      </div>
    </section>
  );
}

function DangerZone() {
  const { t } = useTranslation();
  const [confirm, setConfirm] = useState(false);

  const forceLogout = async () => {
    try {
      const res = await api<{ revoked: number }>('/org/force-logout-all', { method: 'POST' });
      toast(t('admin.settings.forceLogoutDone', { count: res?.revoked ?? 0 }), 'success');
    } catch (err) {
      toast(errorMessage(err, t), 'error');
    }
  };

  return (
    <section className="card adm-section adm-danger">
      <h2 className="error-text">{t('admin.settings.dangerZone')}</h2>
      <div className="adm-danger-row">
        <div>
          <strong>{t('admin.settings.forceLogout')}</strong>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            {t('admin.settings.forceLogoutHint')}
          </p>
        </div>
        <button className="btn danger" onClick={() => setConfirm(true)}>
          <Icon name="logout" size={18} />
          {t('admin.settings.forceLogout')}
        </button>
      </div>
      {confirm && (
        <Confirm
          title={t('admin.settings.forceLogoutTitle')}
          body={t('admin.settings.forceLogoutBody')}
          confirmLabel={t('admin.settings.forceLogout')}
          danger
          onConfirm={forceLogout}
          onClose={() => setConfirm(false)}
        />
      )}
    </section>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const isOwner = useSession((s) => s.me?.active?.permissions.isOwner ?? false);
  const settings = useOrgSettings();

  return (
    <>
      <PageHeader title={t('admin.settings.title')} />
      {settings.isPending ? (
        <Loading />
      ) : settings.isError ? (
        <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
      ) : (
        <>
          <SettingsForm key={JSON.stringify(settings.data)} initial={withDefaults(settings.data)} readOnly={!isOwner} />
          {isOwner && <RecordingSection key={`rec-${JSON.stringify(settings.data)}`} initial={withDefaults(settings.data)} />}
        </>
      )}
      {isOwner && <DataExport />}
      <DangerZone />
    </>
  );
}
