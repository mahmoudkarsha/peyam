import { lazy, Suspense, type ReactNode, useEffect } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router';
import { FullPageSpinner } from '@/components/app/dialogs';
import { AppProviders } from '@/components/app/providers';
import { ForgotPasswordPage, ResetPasswordPage } from '@/features/auth/PasswordPages';
import { InvitePage } from '@/features/auth/InvitePage';
import { LoginPage } from '@/features/auth/LoginPage';
import { NoOrgPage } from '@/features/auth/NoOrgPage';
import { ChatPage } from '@/features/chat/ChatPage';
import { ImpersonationBanner } from '@/components/ImpersonationBanner';
import { useSession } from '@/stores/session';

const AdminApp = lazy(() => import('@/features/admin/AdminApp'));
const PlatformApp = lazy(() => import('@/features/platform/PlatformApp'));

function Root() {
  const status = useSession((s) => s.status);
  const load = useSession((s) => s.load);
  useEffect(() => {
    if (status === 'loading') void load().catch(() => useSession.setState({ status: 'anonymous' }));
  }, [status, load]);
  return (
    <AppProviders>
      <div className="flex h-dvh flex-col">
        <ImpersonationBanner />
        <div className="min-h-0 flex-1">{status === 'loading' ? <FullPageSpinner /> : <Outlet />}</div>
      </div>
    </AppProviders>
  );
}

/** Requires a session; redirects to /login keeping the target. */
function RequireAuth({ children }: { children: ReactNode }) {
  const status = useSession((s) => s.status);
  const location = useLocation();
  if (status !== 'authenticated') {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  return <>{children}</>;
}

/** Requires an active org membership (otherwise shows the "no organization" page). */
function RequireOrg({ children }: { children: ReactNode }) {
  const me = useSession((s) => s.me);
  if (!me?.active) {
    // A platform admin who belongs to no organization works in the platform console.
    if (me?.user.isPlatformAdmin && me.memberships.length === 0) return <Navigate to="/platform" replace />;
    return <NoOrgPage />;
  }
  return <>{children}</>;
}

function RequireOrgAdmin({ children }: { children: ReactNode }) {
  const me = useSession((s) => s.me);
  if (!me?.active?.permissions.isOrgAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function RequirePlatformAdmin({ children }: { children: ReactNode }) {
  const me = useSession((s) => s.me);
  if (!me?.user.isPlatformAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const status = useSession((s) => s.status);
  const next = new URLSearchParams(window.location.search).get('next');
  if (status === 'authenticated') return <Navigate to={next && next.startsWith('/') ? next : '/'} replace />;
  return <>{children}</>;
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/login', element: <GuestOnly><LoginPage /></GuestOnly> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/invite/:token', element: <InvitePage /> },
      {
        path: '/admin/*',
        element: (
          <RequireAuth>
            <RequireOrg>
              <RequireOrgAdmin>
                <Suspense fallback={<FullPageSpinner />}>
                  <AdminApp />
                </Suspense>
              </RequireOrgAdmin>
            </RequireOrg>
          </RequireAuth>
        ),
      },
      {
        path: '/platform/*',
        element: (
          <RequireAuth>
            <RequirePlatformAdmin>
              <Suspense fallback={<FullPageSpinner />}>
                <PlatformApp />
              </Suspense>
            </RequirePlatformAdmin>
          </RequireAuth>
        ),
      },
      ...['/', '/c/:conversationId'].map((path) => ({
        path,
        element: (
          <RequireAuth>
            <RequireOrg>
              <ChatPage />
            </RequireOrg>
          </RequireAuth>
        ),
      })),
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
