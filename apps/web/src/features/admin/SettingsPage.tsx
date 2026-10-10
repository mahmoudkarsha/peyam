import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OrgSettings } from '@messenger/shared';
import { Icon } from '@/components/Icon';
import { Confirm, errorMessage } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { adminKeys, useOrgSettings } from './api';
import { ErrorState, Loading, PageHeader, PolicyFields, validUploadMB } from './shared';

function SettingsForm({ initial, readOnly }: { initial: OrgSettings; readOnly: boolean }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [value, setValue] = useState<OrgSettings>(initial);
  const dirty = (Object.keys(initial) as (keyof OrgSettings)[]).some((k) => initial[k] !== value[k]);
  const valid = validUploadMB(value.maxUploadMB);

  const save = useMutation({
    mutationFn: (body: OrgSettings) => api<OrgSettings>('/org/settings', { method: 'PATCH', body }),
    onSuccess: (data) => {
      qc.setQueryData(adminKeys.settings, data);
      toast(t('admin.settings.saved'), 'success');
      void useSession.getState().load();
    },
    onError: (err) => toast(errorMessage(err, t), 'error'),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!readOnly && valid) save.mutate(value);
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
      {!valid && <p className="error-text">{t('admin.settings.maxUploadInvalid')}</p>}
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
        <SettingsForm key={JSON.stringify(settings.data)} initial={settings.data} readOnly={!isOwner} />
      )}
      {isOwner && <DataExport />}
      <DangerZone />
    </>
  );
}
