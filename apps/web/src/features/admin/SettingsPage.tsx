import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DownloadIcon, FilmIcon, LogOutIcon, ShieldCheckIcon, ShieldIcon, TriangleAlertIcon } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { OrgSettings, UpdateOrgSettingsBody } from '@messenger/shared';
import { ConfirmDialog } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/toasts';
import { adminKeys, useOrgSettings } from './api';
import {
  ErrorState,
  FormError,
  Loading,
  PageHeader,
  PolicyFields,
  RecordingFields,
  Section,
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

function SaveBar({ dirty, valid, pending, onDiscard }: { dirty: boolean; valid: boolean; pending: boolean; onDiscard: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <Button type="button" variant="ghost" disabled={!dirty} onClick={onDiscard}>
        {t('common.discard')}
      </Button>
      <Button type="submit" disabled={!dirty || !valid || pending} data-action="save">
        {pending && <Spinner />}
        {t('common.save')}
      </Button>
    </>
  );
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
    <form onSubmit={submit} data-section="policies">
      <Section
        title={t('admin.settings.policies')}
        description={readOnly ? t('admin.settings.ownerOnly') : undefined}
        icon={readOnly ? ShieldIcon : ShieldCheckIcon}
        footer={!readOnly && <SaveBar dirty={dirty} valid={valid} pending={save.isPending} onDiscard={() => setValue(initial)} />}
      >
        <PolicyFields value={value} disabled={readOnly} onChange={(p) => setValue((v) => ({ ...v, ...p }))} />
        {!validUpload && <FormError>{t('admin.settings.maxUploadInvalid')}</FormError>}
        {!validCall && <FormError>{t('admin.settings.maxCallParticipantsInvalid')}</FormError>}
      </Section>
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

  const onSince =
    initial.recordCalls && initial.recordCallsChangedAt
      ? t('admin.recording.onSince', { date: new Date(initial.recordCallsChangedAt).toLocaleString() })
      : null;

  return (
    <form onSubmit={submit} data-section="recording">
      <Section
        title={t('admin.recording.title')}
        description={onSince ? `${t('admin.recording.ownerOnly')} ${onSince}` : t('admin.recording.ownerOnly')}
        icon={FilmIcon}
        footer={<SaveBar dirty={dirty} valid={valid} pending={save.isPending} onDiscard={() => setValue(initial)} />}
      >
        <RecordingFields value={value} onChange={(p) => setValue((v) => ({ ...v, ...p }))} />
        {!valid && <FormError>{t('admin.recording.retentionInvalid')}</FormError>}
      </Section>
      {confirmOn && (
        <ConfirmDialog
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
    <Section title={t('admin.settings.exportTitle')} description={t('admin.settings.exportHint')} icon={DownloadIcon}>
      <Button variant="outline" asChild>
        <a href="/api/org/export" download>
          <DownloadIcon />
          {t('admin.settings.exportButton')}
        </a>
      </Button>
    </Section>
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
    <Section title={t('admin.settings.dangerZone')} icon={TriangleAlertIcon} danger data-section="danger">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium">{t('admin.settings.forceLogout')}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{t('admin.settings.forceLogoutHint')}</p>
        </div>
        <Button variant="destructive" onClick={() => setConfirm(true)} data-action="force-logout">
          <LogOutIcon className="rtl:-scale-x-100" />
          {t('admin.settings.forceLogout')}
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          title={t('admin.settings.forceLogoutTitle')}
          body={t('admin.settings.forceLogoutBody')}
          confirmLabel={t('admin.settings.forceLogout')}
          danger
          onConfirm={forceLogout}
          onClose={() => setConfirm(false)}
        />
      )}
    </Section>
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
