import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { RecordingsBrowser } from '../recordings/RecordingsBrowser';
import { useMembers } from './api';
import { PageHeader } from './shared';

/** Owner only: the org's call recordings (never posted in conversations). */
export function RecordingsPage() {
  const { t } = useTranslation();
  const members = useMembers();
  const names = useMemo(() => Object.fromEntries((members.data ?? []).map((m) => [m.userId, m.name])), [members.data]);
  const people = useMemo(
    () => (members.data ?? []).map((m) => ({ id: m.userId, name: m.name })).sort((a, b) => a.name.localeCompare(b.name)),
    [members.data],
  );

  return (
    <>
      <PageHeader title={t('recordings.title')} />
      <p className="hint row">
        <Icon name="shield" size={16} />
        {t('recordings.ownerHint')}
      </p>
      <RecordingsBrowser scope={{ kind: 'owner' }} names={names} people={people} />
    </>
  );
}
