import { ErrorView } from "@newstarters/talk-ui/components/error-view";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { NotFoundView } from "@newstarters/talk-ui/components/not-found-view";
import { createBrowserRouter, type RouteObject } from "react-router";
import { loadAccountPage, loadSecondStepPage } from "@/features/account";
import {
  loadForgotPasswordPage,
  loadSetPasswordPage,
  loadSignInPage,
  loadTwoFactorPage,
  RequireSuperAdmin,
} from "@/features/authentication";
import { loadAuditLogPage } from "@/features/audit-log";
import {
  loadCustomerPage,
  loadCustomersPage,
  loadNewCustomerPage,
} from "@/features/customers";
import { loadInvitationsPage } from "@/features/invitations";
import { loadJobsPage } from "@/features/jobs";
import { loadMailPage } from "@/features/mail";
import {
  loadOrganizationPage,
  loadOrganizationsPage,
} from "@/features/organizations";
import { loadOverviewPage } from "@/features/overview";
import { loadPaymentsPage } from "@/features/payments";
import { loadPlansPage } from "@/features/plans";
import { loadSubscriptionsPage } from "@/features/subscriptions";
import { loadSettingsPage } from "@/features/settings";
import { loadUsersPage } from "@/features/users";
import { AppLayout } from "./layouts/app-layout";
import { AuthLayout } from "./layouts/auth-layout";

/** The pages before the login. */
const PUBLIC_PAGES: RouteObject[] = [
  { path: "sign-in", lazy: loadSignInPage },
  { path: "two-factor", lazy: loadTwoFactorPage },
  { path: "forgot-password", lazy: loadForgotPasswordPage },
  { path: "set-password", lazy: loadSetPasswordPage },
];

/** The pages beside the menu. A feature that writes one adds its route here, and turns its entry in the menu of `shell` on. */
const APP_PAGES: RouteObject[] = [
  { index: true, lazy: loadOverviewPage },
  { path: "account", lazy: loadAccountPage },
  {
    path: "customers",
    handle: { crumb: "menu.customers" },
    children: [
      { index: true, lazy: loadCustomersPage },
      { path: "new", lazy: loadNewCustomerPage },
      { path: ":customerId", lazy: loadCustomerPage },
    ],
  },
  {
    path: "organizations",
    handle: { crumb: "menu.organizations" },
    children: [
      { index: true, lazy: loadOrganizationsPage },
      { path: ":organizationId", lazy: loadOrganizationPage },
    ],
  },
  { path: "plans", lazy: loadPlansPage },
  { path: "subscriptions", lazy: loadSubscriptionsPage },
  { path: "payments", lazy: loadPaymentsPage },
  { path: "users", lazy: loadUsersPage },
  { path: "account-invitations", lazy: loadInvitationsPage },
  { path: "settings", lazy: loadSettingsPage },
  { path: "mail", lazy: loadMailPage },
  { path: "jobs", lazy: loadJobsPage },
  { path: "audit-log", lazy: loadAuditLogPage },
  { path: "*", Component: NotFoundView },
];

/** Every address of the app. */
export const routes: RouteObject[] = [
  {
    ErrorBoundary: ErrorView,
    HydrateFallback: LoadingView,
    children: [
      {
        Component: AuthLayout,
        children: [{ ErrorBoundary: ErrorView, children: PUBLIC_PAGES }],
      },
      {
        Component: RequireSuperAdmin,
        children: [
          // Beside no menu: what it leads to asks for nothing that a login without the second step is refused.
          {
            Component: AuthLayout,
            children: [{ path: "second-step", lazy: loadSecondStepPage }],
          },
          {
            Component: AppLayout,
            children: [{ ErrorBoundary: ErrorView, children: APP_PAGES }],
          },
        ],
      },
    ],
  },
];

/** The router of the browser. */
export const router = createBrowserRouter(routes);
