import { AlertTriangleIcon, InboxIcon, type LucideIcon, RefreshCwIcon, ScaleIcon, ZapIcon } from 'lucide-react';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from 'cn';
import { DEFAULT_ORG_SETTINGS, OWNER_ONLY_SETTINGS, type OrgSettings, type UpdateOrgSettingsBody } from '@messenger/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { errorMessage } from '@/lib/errors';

/** Title row at the top of a console page. */
export function PageHeader({ title, description, children }: { title: ReactNode; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  );
}

export function Loading() {
  return (
    <div className="grid place-items-center py-16 text-muted-foreground" data-testid="loading">
      <Spinner className="size-7" />
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
      <AlertTriangleIcon className="size-5 shrink-0" />
      <span className="flex-1">{errorMessage(error, t)}</span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCwIcon /> {t('common.refresh')}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ children, icon: Icon = InboxIcon }: { children: ReactNode; icon?: LucideIcon }) {
  return (
    <Empty className="py-12" data-testid="empty-state">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

export function StatCard({ label, value, icon: Icon, tone = 'primary' }: { label: string; value: number | undefined; icon: LucideIcon; tone?: 'primary' | 'success' | 'warning' | 'muted' }) {
  return (
    <Card className="gap-0 py-0" data-testid="stat-card">
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="truncate text-sm text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums" data-testid="stat-value">
            {value === undefined ? '–' : value.toLocaleString()}
          </p>
        </div>
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-xl',
            tone === 'primary' && 'bg-primary/10 text-primary',
            tone === 'success' && 'bg-success/10 text-success',
            tone === 'warning' && 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
            tone === 'muted' && 'bg-muted text-muted-foreground',
          )}
        >
          <Icon className="size-5" />
        </span>
      </CardContent>
    </Card>
  );
}

export function RefreshButton({ onClick, busy }: { onClick: () => void; busy?: boolean }) {
  const { t } = useTranslation();
  return (
    <Button variant="outline" size="sm" onClick={onClick} disabled={busy}>
      <RefreshCwIcon className={cn(busy && 'animate-spin')} />
      {t('common.refresh')}
    </Button>
  );
}

/** A titled card section of a console page. */
export function Section({
  title,
  description,
  icon: Icon,
  danger,
  children,
  footer,
  className,
  ...rest
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  danger?: boolean;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
} & Omit<ComponentProps<'section'>, 'title'>) {
  return (
    <section className={cn('rounded-xl border bg-card text-card-foreground shadow-xs', danger && 'border-destructive/40', className)} {...rest}>
      <div className="flex items-start gap-3 border-b px-5 py-4">
        {Icon && <Icon className={cn('mt-0.5 size-5 shrink-0 text-muted-foreground', danger && 'text-destructive')} />}
        <div className="min-w-0">
          <h2 className={cn('font-semibold', danger && 'text-destructive')}>{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children && <div className="px-5 py-4">{children}</div>}
      {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/30 px-5 py-3">{footer}</div>}
    </section>
  );
}

/** A setting row: title and hint at the start, a control at the end. */
function SettingRow({
  title,
  hint,
  htmlFor,
  disabled,
  children,
}: {
  title: string;
  hint: string;
  htmlFor: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-6 py-3.5 first:pt-0 last:pb-0', disabled && 'opacity-60')}>
      <label htmlFor={htmlFor} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{hint}</span>
      </label>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function SwitchSetting({
  title,
  hint,
  name,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  hint: string;
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <SettingRow title={title} hint={hint} htmlFor={id} disabled={disabled}>
      <Switch id={id} name={name} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </SettingRow>
  );
}

function NumberSetting({
  title,
  hint,
  id,
  value,
  min,
  max,
  disabled,
  onChange,
}: {
  title: string;
  hint: string;
  id: string;
  value: number | null;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <SettingRow title={title} hint={hint} htmlFor={id} disabled={disabled}>
      <Input
        id={id}
        type="number"
        className="w-28 text-end tabular-nums"
        min={min}
        max={max}
        step={1}
        value={value !== null && Number.isFinite(value) ? value : ''}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
      />
    </SettingRow>
  );
}

/**
 * Org policy fields (single-device, upload size, calls, video). Shared by the org admin
 * settings page and the platform org detail page.
 */
export function PolicyFields({
  value,
  onChange,
  disabled,
}: {
  value: OrgSettings;
  onChange: (patch: Partial<OrgSettings>) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="divide-y">
      <SwitchSetting
        name="singleDevice"
        title={t('admin.settings.singleDevice')}
        hint={t('admin.settings.singleDeviceHint')}
        checked={value.singleDevice}
        disabled={disabled}
        onChange={(v) => onChange({ singleDevice: v })}
      />
      <NumberSetting
        id="policy-max-upload"
        title={t('admin.settings.maxUpload')}
        hint={t('admin.settings.maxUploadHint')}
        value={value.maxUploadMB}
        min={1}
        max={2048}
        disabled={disabled}
        onChange={(v) => onChange({ maxUploadMB: v })}
      />
      <SwitchSetting
        name="allowCalls"
        title={t('admin.settings.allowCalls')}
        hint={t('admin.settings.allowCallsHint')}
        checked={value.allowCalls}
        disabled={disabled}
        onChange={(v) => onChange({ allowCalls: v, ...(v ? {} : { allowVideo: false }) })}
      />
      <SwitchSetting
        name="allowVideo"
        title={t('admin.settings.allowVideo')}
        hint={t('admin.settings.allowVideoHint')}
        checked={value.allowVideo}
        disabled={disabled || !value.allowCalls}
        onChange={(v) => onChange({ allowVideo: v })}
      />
      <SwitchSetting
        name="allowGroupCalls"
        title={t('admin.settings.allowGroupCalls')}
        hint={t('admin.settings.allowGroupCallsHint')}
        checked={value.allowGroupCalls}
        disabled={disabled || !value.allowCalls}
        onChange={(v) => onChange({ allowGroupCalls: v })}
      />
      <SwitchSetting
        name="allowScreenShare"
        title={t('admin.settings.allowScreenShare')}
        hint={t('admin.settings.allowScreenShareHint')}
        checked={value.allowScreenShare}
        disabled={disabled || !value.allowCalls}
        onChange={(v) => onChange({ allowScreenShare: v })}
      />
      <NumberSetting
        id="policy-max-call"
        title={t('admin.settings.maxCallParticipants')}
        hint={t('admin.settings.maxCallParticipantsHint')}
        value={value.maxCallParticipants}
        min={2}
        max={200}
        disabled={disabled || !value.allowCalls}
        onChange={(v) => onChange({ maxCallParticipants: v })}
      />
    </div>
  );
}

function Note({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground">
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/**
 * Call recording (owner only in /admin; the platform admin in /platform): recordCalls and
 * the retention period. The org is responsible for consent, so the hint says so.
 */
export function RecordingFields({
  value,
  onChange,
  disabled,
}: {
  value: OrgSettings;
  onChange: (patch: Partial<OrgSettings>) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const autoDelete = value.recordingRetentionDays !== null;
  return (
    <div className="flex flex-col gap-4">
      <div className="divide-y">
        <SwitchSetting
          name="recordCalls"
          title={t('admin.recording.recordCalls')}
          hint={t('admin.recording.recordCallsHint')}
          checked={value.recordCalls}
          disabled={disabled}
          onChange={(v) => onChange({ recordCalls: v })}
        />
        <SwitchSetting
          name="autoDelete"
          title={t('admin.recording.autoDelete')}
          hint={t('admin.recording.autoDeleteHint')}
          checked={autoDelete}
          disabled={disabled}
          onChange={(v) => onChange({ recordingRetentionDays: v ? 90 : null })}
        />
        {autoDelete && (
          <NumberSetting
            id="policy-retention"
            title={t('admin.recording.retentionDays')}
            hint={t('admin.recording.retentionDaysHint')}
            value={value.recordingRetentionDays}
            min={1}
            max={3650}
            disabled={disabled}
            onChange={(v) => onChange({ recordingRetentionDays: v })}
          />
        )}
      </div>
      <Note icon={ScaleIcon}>{t('admin.recording.legalNote')}</Note>
      <Note icon={ZapIcon}>{t('admin.recording.costNote')}</Note>
    </div>
  );
}

/** Inline validation message under a form section. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-3 text-sm text-destructive">
      {children}
    </p>
  );
}

/** A small "status" pill. */
export function StatusBadge({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'muted'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        tone === 'ok' && 'bg-success/10 text-success',
        tone === 'warn' && 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
        tone === 'bad' && 'bg-destructive/10 text-destructive',
        tone === 'muted' && 'bg-muted text-muted-foreground',
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

/** Fills settings an older server does not send yet with their defaults. */
export function withDefaults(s: Partial<OrgSettings>): OrgSettings {
  return { ...DEFAULT_ORG_SETTINGS, ...s };
}

const OWNER_ONLY = new Set<string>(OWNER_ONLY_SETTINGS);

/**
 * The changed fields only, so an admin never sends owner-only settings and nobody sends
 * server-managed ones (recordCallsChangedAt). `scope` picks policy or recording fields.
 */
export function settingsPatch(initial: OrgSettings, value: OrgSettings, scope: 'policies' | 'recording' | 'all'): UpdateOrgSettingsBody {
  const patch: Record<string, unknown> = {};
  for (const k of Object.keys(value) as (keyof OrgSettings)[]) {
    if (k === 'recordCallsChangedAt' || initial[k] === value[k]) continue;
    if (scope === 'policies' && OWNER_ONLY.has(k)) continue;
    if (scope === 'recording' && !OWNER_ONLY.has(k)) continue;
    patch[k] = value[k];
  }
  return patch as UpdateOrgSettingsBody;
}

export function validCallParticipants(n: number): boolean {
  return Number.isInteger(n) && n >= 2 && n <= 200;
}

export function validRetention(days: number | null): boolean {
  return days === null || (Number.isInteger(days) && days >= 1 && days <= 3650);
}

/** True when the max upload value is a whole number in the allowed range. */
export function validUploadMB(mb: number): boolean {
  return Number.isInteger(mb) && mb >= 1 && mb <= 2048;
}
