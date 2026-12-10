import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { ArrowLeftIcon, BuildingIcon, FilmIcon, ShieldAlertIcon, Trash2Icon, TriangleAlertIcon } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { OrgSettings, OrgSummary } from '@messenger/shared';
import { ConfirmDialog } from '@/components/app/dialogs';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { errorMessage } from '@/lib/errors';
import { toast } from '@/stores/toasts';
import {
  ErrorState,
  FormError,
  Loading,
  PageHeader,
  PolicyFields,
  RecordingFields,
  Section,
  settingsPatch,
  StatusBadge,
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

  const footer = (
    <>
      <Button
        type="button"
        variant="ghost"
        disabled={!dirty}
        onClick={() => {
          setName(org.name);
          setSettings(initial);
        }}
      >
        {t('common.discard')}
      </Button>
      <Button type="submit" disabled={!dirty || !valid || update.isPending} data-action="save">
        {update.isPending && <Spinner />}
        {t('common.save')}
      </Button>
    </>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" data-section="org-settings">
      <Section title={t('platform.org.general')} icon={BuildingIcon}>
        <Field>
          <FieldLabel htmlFor="org-detail-name">{t('platform.orgs.name')}</FieldLabel>
          <Input id="org-detail-name" className="max-w-md" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </Field>
      </Section>
      <Section title={t('admin.settings.policies')}>
        <PolicyFields value={settings} onChange={(p) => setSettings((s) => ({ ...s, ...p }))} />
      </Section>
      <Section title={t('admin.recording.title')} description={t('platform.org.recordingOverride')} icon={FilmIcon} footer={footer}>
        <RecordingFields value={settings} onChange={(p) => setSettings((s) => ({ ...s, ...p }))} />
        {!valid && (
          <FormError>
            {!validName
              ? t('platform.orgs.invalid.name')
              : !validUpload
                ? t('admin.settings.maxUploadInvalid')
                : !validCall
                  ? t('admin.settings.maxCallParticipantsInvalid')
                  : t('admin.recording.retentionInvalid')}
          </FormError>
        )}
      </Section>
      {confirmRecording && (
        <ConfirmDialog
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

function DangerRow({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function StatusSection({ org }: { org: OrgSummary }) {
  const { t } = useTranslation();
  const update = useUpdateOrg(org);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  return (
    <Section title={t('admin.settings.dangerZone')} icon={TriangleAlertIcon} danger data-section="danger">
      <div className="divide-y">
        <DangerRow
          title={org.suspended ? t('platform.org.unsuspend') : t('platform.org.suspend')}
          hint={org.suspended ? t('platform.org.unsuspendHint') : t('platform.org.suspendHint')}
        >
          <Button
            variant={org.suspended ? 'outline' : 'destructive'}
            disabled={update.isPending}
            onClick={() => (org.suspended ? update.mutate({ suspended: false }) : setConfirm(true))}
            data-action={org.suspended ? 'unsuspend' : 'suspend'}
          >
            {org.suspended ? t('platform.org.unsuspend') : t('platform.org.suspend')}
          </Button>
        </DangerRow>
        <DangerRow title={t('platform.org.delete')} hint={t('platform.org.deleteHint')}>
          <Button variant="destructive" onClick={() => setDeleting(true)} data-action="delete-org">
            <Trash2Icon />
            {t('platform.org.delete')}
          </Button>
        </DangerRow>
      </div>
      {confirm && (
        <ConfirmDialog
          title={t('platform.org.suspendTitle', { name: org.name })}
          body={t('platform.org.suspendBody')}
          confirmLabel={t('platform.org.suspend')}
          danger
          onConfirm={() => update.mutateAsync({ suspended: true }).then(() => undefined, () => undefined)}
          onClose={() => setConfirm(false)}
        />
      )}
      {deleting && <DeleteOrgModal org={org} onClose={() => setDeleting(false)} onDeleted={() => navigate('/platform/orgs')} />}
    </Section>
  );
}

/** Recordings of one org, opened by the platform admin (support and legal requests). */
function OrgRecordings({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4">
      <div role="note" className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
        <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" />
        <span>{t('platform.org.recordingsBanner')}</span>
      </div>
      <RecordingsBrowser scope={{ kind: 'platform', orgId }} />
    </div>
  );
}

export function OrgDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const org = useOrg(id);

  return (
    <>
      <div className="flex items-start gap-2">
        <Button asChild variant="ghost" size="icon" className="mt-0.5 shrink-0" aria-label={t('common.back')} title={t('common.back')}>
          <Link to="/platform/orgs">
            <ArrowLeftIcon className="rtl:-scale-x-100" />
          </Link>
        </Button>
        <div className="min-w-0 flex-1">
          <PageHeader
            title={org.data?.name ?? t('platform.org.title')}
            description={
              org.data && (
                <>
                  <span dir="ltr" className="font-mono">
                    {org.data.slug}
                  </span>{' '}
                  · {t('platform.orgs.memberCount', { count: org.data.memberCount })} ·{' '}
                  {t('platform.org.createdOn', { date: dayjs(org.data.createdAt).format('YYYY-MM-DD') })}
                </>
              )
            }
          >
            {org.data && (
              <StatusBadge tone={org.data.suspended ? 'bad' : 'ok'}>
                {org.data.suspended ? t('platform.orgs.suspended') : t('platform.orgs.active')}
              </StatusBadge>
            )}
          </PageHeader>
        </div>
      </div>
      {org.isPending ? (
        <Loading />
      ) : org.isError ? (
        <ErrorState error={org.error} onRetry={() => void org.refetch()} />
      ) : (
        <Tabs defaultValue="settings" className="gap-6">
          <TabsList>
            <TabsTrigger value="settings">{t('platform.org.tabSettings')}</TabsTrigger>
            <TabsTrigger value="recordings">{t('platform.org.tabRecordings')}</TabsTrigger>
          </TabsList>
          <TabsContent value="settings" className="flex flex-col gap-6">
            <OrgForm key={JSON.stringify([org.data.name, org.data.settings])} org={org.data} />
            <StatusSection org={org.data} />
          </TabsContent>
          <TabsContent value="recordings">
            <OrgRecordings orgId={org.data.id} />
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}
