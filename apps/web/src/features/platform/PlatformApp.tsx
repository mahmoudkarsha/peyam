import { ArrowLeftIcon, BuildingIcon, GlobeIcon, LayoutDashboardIcon, ShieldIcon, UsersIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, Route, Routes } from 'react-router';
import { type ConsoleNavGroup, ConsoleShell } from '@/components/app/console-shell';
import { useSession } from '@/stores/session';
import { OrgDetailPage } from './OrgDetailPage';
import { OrgsPage } from './OrgsPage';
import { OverviewPage } from './OverviewPage';
import { UsersPage } from './UsersPage';

/** Platform (super-admin) console, mounted at /platform/*. Sign out lives in the user menu. */
export default function PlatformApp() {
  const { t } = useTranslation();
  const isOrgAdmin = useSession((s) => s.me?.active?.permissions.isOrgAdmin ?? false);
  const hasOrg = useSession((s) => !!s.me?.active);

  const nav: ConsoleNavGroup[] = [
    {
      label: t('platform.title'),
      items: [
        { to: '/platform', end: true, label: t('platform.nav.overview'), icon: LayoutDashboardIcon },
        { to: '/platform/orgs', label: t('platform.nav.orgs'), icon: BuildingIcon },
        { to: '/platform/users', label: t('platform.nav.users'), icon: UsersIcon },
      ],
    },
    {
      items: [
        ...(isOrgAdmin ? [{ to: '/admin', label: t('nav.admin'), icon: ShieldIcon }] : []),
        ...(hasOrg ? [{ to: '/', end: true, label: t('nav.chats'), icon: ArrowLeftIcon, flip: true }] : []),
      ],
    },
  ];

  return (
    <ConsoleShell title={t('platform.title')} subtitle="Messenger" icon={GlobeIcon} nav={nav} testId="platform">
      <Routes>
        <Route index element={<OverviewPage />} />
        <Route path="orgs" element={<OrgsPage />} />
        <Route path="orgs/:id" element={<OrgDetailPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="*" element={<Navigate to="/platform" replace />} />
      </Routes>
    </ConsoleShell>
  );
}
