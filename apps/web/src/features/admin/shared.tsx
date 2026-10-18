import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DEFAULT_ORG_SETTINGS, OWNER_ONLY_SETTINGS, type OrgSettings, type UpdateOrgSettingsBody } from '@messenger/shared';
import { Icon, type IconName } from '@/components/Icon';
import { errorMessage, Spinner } from '@/components/ui';

/** Page header inside `.admin-main`. */
export function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <header>
      <h1>{title}</h1>
      {children}
    </header>
  );
}

export function Loading() {
  return (
    <div className="adm-loading">
      <Spinner size={28} />
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="card adm-section">
      <div className="row">
        <Icon name="alert" className="error-text" />
        <span className="error-text spacer">{errorMessage(error, t)}</span>
        {onRetry && (
          <button className="btn secondary sm" onClick={onRetry}>
            <Icon name="refresh" size={16} />
            {t('common.refresh')}
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="adm-empty">{children}</div>;
}

export function StatCard({ label, value, icon }: { label: string; value: number | undefined; icon: IconName }) {
  return (
    <div className="card stat">
      <div className="row">
        <span className="label spacer">{label}</span>
        <Icon name={icon} size={18} className="muted" />
      </div>
      <div className="value">{value === undefined ? '–' : value.toLocaleString()}</div>
    </div>
  );
}

export function RefreshButton({ onClick, busy }: { onClick: () => void; busy?: boolean }) {
  const { t } = useTranslation();
  return (
    <button className="btn secondary sm" onClick={onClick} disabled={busy}>
      <Icon name="refresh" size={16} />
      {t('common.refresh')}
    </button>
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
    <div>
      <label className="adm-policy">
        <input
          type="checkbox"
          checked={value.singleDevice}
          disabled={disabled}
          onChange={(e) => onChange({ singleDevice: e.target.checked })}
        />
        <span className="adm-policy-text">
          <strong>{t('admin.settings.singleDevice')}</strong>
          <span className="hint">{t('admin.settings.singleDeviceHint')}</span>
        </span>
      </label>
      <div className="adm-policy">
        <span className="adm-policy-text">
          <label htmlFor="policy-max-upload">
            <strong>{t('admin.settings.maxUpload')}</strong>
          </label>
          <span className="hint">{t('admin.settings.maxUploadHint')}</span>
        </span>
        <input
          id="policy-max-upload"
          className="input"
          type="number"
          min={1}
          max={2048}
          step={1}
          value={Number.isFinite(value.maxUploadMB) ? value.maxUploadMB : ''}
          disabled={disabled}
          onChange={(e) => onChange({ maxUploadMB: e.target.value === '' ? NaN : Number(e.target.value) })}
        />
      </div>
      <label className="adm-policy">
        <input
          type="checkbox"
          checked={value.allowCalls}
          disabled={disabled}
          onChange={(e) => onChange({ allowCalls: e.target.checked, ...(e.target.checked ? {} : { allowVideo: false }) })}
        />
        <span className="adm-policy-text">
          <strong>{t('admin.settings.allowCalls')}</strong>
          <span className="hint">{t('admin.settings.allowCallsHint')}</span>
        </span>
      </label>
      <label className="adm-policy">
        <input
          type="checkbox"
          checked={value.allowVideo}
          disabled={disabled || !value.allowCalls}
          onChange={(e) => onChange({ allowVideo: e.target.checked })}
        />
        <span className="adm-policy-text">
          <strong>{t('admin.settings.allowVideo')}</strong>
          <span className="hint">{t('admin.settings.allowVideoHint')}</span>
        </span>
      </label>
      <label className="adm-policy">
        <input
          type="checkbox"
          name="allowGroupCalls"
          checked={value.allowGroupCalls}
          disabled={disabled || !value.allowCalls}
          onChange={(e) => onChange({ allowGroupCalls: e.target.checked })}
        />
        <span className="adm-policy-text">
          <strong>{t('admin.settings.allowGroupCalls')}</strong>
          <span className="hint">{t('admin.settings.allowGroupCallsHint')}</span>
        </span>
      </label>
      <label className="adm-policy">
        <input
          type="checkbox"
          name="allowScreenShare"
          checked={value.allowScreenShare}
          disabled={disabled || !value.allowCalls}
          onChange={(e) => onChange({ allowScreenShare: e.target.checked })}
        />
        <span className="adm-policy-text">
          <strong>{t('admin.settings.allowScreenShare')}</strong>
          <span className="hint">{t('admin.settings.allowScreenShareHint')}</span>
        </span>
      </label>
      <div className="adm-policy">
        <span className="adm-policy-text">
          <label htmlFor="policy-max-call">
            <strong>{t('admin.settings.maxCallParticipants')}</strong>
          </label>
          <span className="hint">{t('admin.settings.maxCallParticipantsHint')}</span>
        </span>
        <input
          id="policy-max-call"
          className="input"
          type="number"
          min={2}
          max={200}
          step={1}
          value={Number.isFinite(value.maxCallParticipants) ? value.maxCallParticipants : ''}
          disabled={disabled || !value.allowCalls}
          onChange={(e) => onChange({ maxCallParticipants: e.target.value === '' ? NaN : Number(e.target.value) })}
        />
      </div>
    </div>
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
    <div>
      <label className="adm-policy">
        <input
          type="checkbox"
          name="recordCalls"
          checked={value.recordCalls}
          disabled={disabled}
          onChange={(e) => onChange({ recordCalls: e.target.checked })}
        />
        <span className="adm-policy-text">
          <strong>{t('admin.recording.recordCalls')}</strong>
          <span className="hint">{t('admin.recording.recordCallsHint')}</span>
        </span>
      </label>
      <label className="adm-policy">
        <input
          type="checkbox"
          name="autoDelete"
          checked={autoDelete}
          disabled={disabled}
          onChange={(e) => onChange({ recordingRetentionDays: e.target.checked ? 90 : null })}
        />
        <span className="adm-policy-text">
          <strong>{t('admin.recording.autoDelete')}</strong>
          <span className="hint">{t('admin.recording.autoDeleteHint')}</span>
        </span>
      </label>
      {autoDelete && (
        <div className="adm-policy">
          <span className="adm-policy-text">
            <label htmlFor="policy-retention">
              <strong>{t('admin.recording.retentionDays')}</strong>
            </label>
            <span className="hint">{t('admin.recording.retentionDaysHint')}</span>
          </span>
          <input
            id="policy-retention"
            className="input"
            type="number"
            min={1}
            max={3650}
            step={1}
            value={Number.isFinite(value.recordingRetentionDays) ? (value.recordingRetentionDays ?? '') : ''}
            disabled={disabled}
            onChange={(e) => onChange({ recordingRetentionDays: e.target.value === '' ? NaN : Number(e.target.value) })}
          />
        </div>
      )}
      <p className="hint adm-note">
        <Icon name="alert" size={16} />
        <span>{t('admin.recording.legalNote')}</span>
      </p>
      <p className="hint adm-note">
        <Icon name="bolt" size={16} />
        <span>{t('admin.recording.costNote')}</span>
      </p>
    </div>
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
