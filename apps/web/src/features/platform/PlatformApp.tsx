import { useTranslation } from 'react-i18next';
import { Navigate, NavLink, Route, Routes } from 'react-router';
import { Icon } from '@/components/Icon';
import { useSession } from '@/stores/session';
import { OrgDetailPage } from './OrgDetailPage';
import { OrgsPage } from './OrgsPage';
import { OverviewPage } from './OverviewPage';
import { UsersPage } from './UsersPage';
import '../admin/admin.css';

/** Platform (super-admin) console, mounted at /platform/*. */
export default function PlatformApp() {
  const { t } = useTranslation();
  const isOrgAdmin = useSession((s) => s.me?.active?.permissions.isOrgAdmin ?? false);
  const hasOrg = useSession((s) => !!s.me?.active);
  const signOut = useSession((s) => s.signOut);

  return (
    <div className="admin">
      <nav className="admin-nav" aria-label={t('platform.title')}>
        <div className="adm-nav-title">
          <Icon name="globe" />
          <span className="truncate">{t('platform.title')}</span>
        </div>
        <NavLink to="/platform" end>
          <Icon name="stats" />
          {t('platform.nav.overview')}
        </NavLink>
        <NavLink to="/platform/orgs">
          <Icon name="building" />
          {t('platform.nav.orgs')}
        </NavLink>
        <NavLink to="/platform/users">
          <Icon name="users" />
          {t('platform.nav.users')}
        </NavLink>
        <div className="adm-nav-sep" />
        {isOrgAdmin && (
          <NavLink to="/admin">
            <Icon name="shield" />
            {t('nav.admin')}
          </NavLink>
        )}
        {hasOrg && (
          <NavLink to="/" end>
            <Icon name="back" className="flip-rtl" />
            {t('nav.chats')}
          </NavLink>
        )}
        {!hasOrg && (
          <button type="button" className="adm-nav-btn" onClick={() => void signOut()}>
            <Icon name="logout" />
            {t('auth.signOut')}
          </button>
        )}
      </nav>
      <main className="admin-main">
        <Routes>
          <Route index element={<OverviewPage />} />
          <Route path="orgs" element={<OrgsPage />} />
          <Route path="orgs/:id" element={<OrgDetailPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="*" element={<Navigate to="/platform" replace />} />
        </Routes>
      </main>
    </div>
  );
}
