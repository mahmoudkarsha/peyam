import { useTranslation } from 'react-i18next';
import { Navigate, NavLink, Route, Routes } from 'react-router';
import { Icon } from '@/components/Icon';
import { useSession } from '@/stores/session';
import { InvitationsPage } from './InvitationsPage';
import { MembersPage } from './MembersPage';
import { OverviewPage } from './OverviewPage';
import { RecordingsPage } from './RecordingsPage';
import { SettingsPage } from './SettingsPage';
import './admin.css';

/** Organization admin console, mounted at /admin/*. */
export default function AdminApp() {
  const { t } = useTranslation();
  const orgName = useSession((s) => s.me?.active?.org?.name ?? '');
  const isPlatformAdmin = useSession((s) => s.me?.user.isPlatformAdmin ?? false);
  const isOwner = useSession((s) => s.me?.active?.permissions.isOwner ?? false);

  return (
    <div className="admin">
      <nav className="admin-nav" aria-label={t('admin.title')}>
        <div className="adm-nav-title" title={orgName}>
          <Icon name="building" />
          <span className="truncate">{orgName}</span>
        </div>
        <NavLink to="/admin" end>
          <Icon name="stats" />
          {t('admin.nav.overview')}
        </NavLink>
        <NavLink to="/admin/members">
          <Icon name="users" />
          {t('admin.nav.members')}
        </NavLink>
        <NavLink to="/admin/invitations">
          <Icon name="userPlus" />
          {t('admin.nav.invitations')}
        </NavLink>
        <NavLink to="/admin/settings">
          <Icon name="settings" />
          {t('admin.nav.settings')}
        </NavLink>
        {isOwner && (
          <NavLink to="/admin/recordings">
            <Icon name="film" />
            {t('admin.nav.recordings')}
          </NavLink>
        )}
        <div className="adm-nav-sep" />
        {isPlatformAdmin && (
          <NavLink to="/platform">
            <Icon name="shield" />
            {t('nav.platform')}
          </NavLink>
        )}
        <NavLink to="/" end>
          <Icon name="back" className="flip-rtl" />
          {t('nav.chats')}
        </NavLink>
      </nav>
      <main className="admin-main">
        <Routes>
          <Route index element={<OverviewPage />} />
          <Route path="members" element={<MembersPage />} />
          <Route path="invitations" element={<InvitationsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="recordings" element={isOwner ? <RecordingsPage /> : <Navigate to="/admin" replace />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
