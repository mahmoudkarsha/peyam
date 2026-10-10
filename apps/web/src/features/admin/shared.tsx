import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { OrgSettings } from '@messenger/shared';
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
    </div>
  );
}

/** True when the max upload value is a whole number in the allowed range. */
export function validUploadMB(mb: number): boolean {
  return Number.isInteger(mb) && mb >= 1 && mb <= 2048;
}
