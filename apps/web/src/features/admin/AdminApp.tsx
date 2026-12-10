import { ArrowLeftIcon, BuildingIcon, FilmIcon, LayoutDashboardIcon, SettingsIcon, ShieldIcon, UserPlusIcon, UsersIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, Route, Routes } from 'react-router';
import { type ConsoleNavGroup, ConsoleShell } from '@/components/app/console-shell';
import { useSession } from '@/stores/session';
import { InvitationsPage } from './InvitationsPage';
import { MembersPage } from './MembersPage';
import { OverviewPage } from './OverviewPage';
import { RecordingsPage } from './RecordingsPage';
import { SettingsPage } from './SettingsPage';

/** Organization admin console, mounted at /admin/*. */
export default function AdminApp() {
  const { t } = useTranslation();
  const orgName = useSession((s) => s.me?.active?.org?.name ?? '');
  const isPlatformAdmin = useSession((s) => s.me?.user.isPlatformAdmin ?? false);
  const isOwner = useSession((s) => s.me?.active?.permissions.isOwner ?? false);

  const nav: ConsoleNavGroup[] = [
    {
      label: t('admin.title'),
      items: [
        { to: '/admin', end: true, label: t('admin.nav.overview'), icon: LayoutDashboardIcon },
        { to: '/admin/members', label: t('admin.nav.members'), icon: UsersIcon },
        { to: '/admin/invitations', label: t('admin.nav.invitations'), icon: UserPlusIcon },
        { to: '/admin/settings', label: t('admin.nav.settings'), icon: SettingsIcon },
        ...(isOwner ? [{ to: '/admin/recordings', label: t('admin.nav.recordings'), icon: FilmIcon }] : []),
      ],
    },
    {
      items: [
        ...(isPlatformAdmin ? [{ to: '/platform', label: t('nav.platform'), icon: ShieldIcon }] : []),
        { to: '/', end: true, label: t('nav.chats'), icon: ArrowLeftIcon, flip: true },
      ],
    },
  ];

  return (
    <ConsoleShell title={orgName} subtitle={t('admin.title')} icon={BuildingIcon} nav={nav} testId="admin">
      <Routes>
        <Route index element={<OverviewPage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="invitations" element={<InvitationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="recordings" element={isOwner ? <RecordingsPage /> : <Navigate to="/admin" replace />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </ConsoleShell>
  );
}
