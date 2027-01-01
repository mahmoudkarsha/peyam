import { ErrorView } from "@newstarters/talk-ui/components/error-view";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { NotFoundView } from "@newstarters/talk-ui/components/not-found-view";
import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { loadAccountPage, loadSecondStepPage } from "@/features/account";
import {
  loadAdministrationLayout,
  loadAuditLogPage,
  loadInvitationsPage,
  loadMembersPage,
  loadOverviewPage,
  loadSettingsPage,
} from "@/features/administration";
import {
  loadAcceptInvitationPage,
  loadForgotPasswordPage,
  loadResetPasswordPage,
  loadSignInPage,
  loadSignUpPage,
  loadTwoFactorPage,
  loadVerifyEmailPage,
  RequireLogin,
  RequirePermission,
} from "@/features/authentication";
import { CallArea, loadCallsPage } from "@/features/calls";
import {
  loadConversationsLayout,
  loadNoConversationPage,
} from "@/features/conversations";
import {
  ChatSession,
  ForgetsOtherPeople,
  loadConversationPage,
} from "@/features/messages";
import {
  loadRecordingAccessesPage,
  loadRecordingsLayout,
  loadRecordingsPage,
} from "@/features/recordings";
import { loadOrganizationPage } from "@/features/organization";
import { loadPlanPage } from "@/features/plan";
import {
  loadNoOrganizationPage,
  RequireNoOrganization,
  RequireOrganization,
} from "@/features/shell";
import { AppLayout } from "./layouts/app-layout";
import { FILLS_A_PHONE } from "./layouts/fills-a-phone";
import { AuthLayout } from "./layouts/auth-layout";
import { PageArea } from "./layouts/page-area";
import { OLD_ADDRESSES } from "./old-addresses";

/** The pages before the login. */
const PUBLIC_PAGES: RouteObject[] = [
  { path: "sign-in", lazy: loadSignInPage },
  { path: "sign-up", lazy: loadSignUpPage },
  { path: "verify-email", lazy: loadVerifyEmailPage },
  { path: "forgot-password", lazy: loadForgotPasswordPage },
  { path: "reset-password", lazy: loadResetPasswordPage },
  { path: "two-factor", lazy: loadTwoFactorPage },
  { path: "invite/:token", lazy: loadAcceptInvitationPage },
];

/** The pages of an organization. A feature that writes one adds its route here, and its entry in the menu of `shell`. */
const APP_PAGES: RouteObject[] = [
  { index: true, element: <Navigate to="chats" replace /> },
  {
    path: "chats",
    lazy: loadConversationsLayout,
    children: [
      { index: true, lazy: loadNoConversationPage },
      {
        path: ":conversationId",
        lazy: loadConversationPage,
        handle: FILLS_A_PHONE,
      },
    ],
  },
  {
    Component: PageArea,
    children: [
      { path: "calls", lazy: loadCallsPage },
      {
        path: "administration",
        element: <RequirePermission permission="member:update" />,
        // A route below the permission, as `lazy` would replace the element that asks for it.
        children: [
          {
            lazy: loadAdministrationLayout,
            children: [
              { index: true, lazy: loadOverviewPage },
              { path: "members", lazy: loadMembersPage },
              { path: "invitations", lazy: loadInvitationsPage },
              { path: "settings", lazy: loadSettingsPage },
              { path: "plan", lazy: loadPlanPage },
              { path: "audit-log", lazy: loadAuditLogPage },
            ],
          },
        ],
      },
      {
        path: "recordings",
        element: <RequirePermission permission="recording:read" />,
        children: [
          {
            lazy: loadRecordingsLayout,
            children: [
              { index: true, lazy: loadRecordingsPage },
              { path: "accesses", lazy: loadRecordingAccessesPage },
            ],
          },
        ],
      },
      { path: "account", lazy: loadAccountPage },
      { path: "organization", lazy: loadOrganizationPage },
      { path: "*", Component: NotFoundView },
    ],
  },
];

/** Every address of the app. */
export const routes: RouteObject[] = [
  {
    ErrorBoundary: ErrorView,
    HydrateFallback: LoadingView,
    Component: ForgetsOtherPeople,
    children: [
      ...OLD_ADDRESSES,
      {
        Component: AuthLayout,
        children: [
          { ErrorBoundary: ErrorView, children: PUBLIC_PAGES },
          {
            Component: RequireLogin,
            children: [
              // Beside no menu and no chat: it asks for nothing that a login without the second step is refused.
              { path: "second-step", lazy: loadSecondStepPage },
              {
                Component: RequireNoOrganization,
                children: [
                  { path: "no-organization", lazy: loadNoOrganizationPage },
                ],
              },
            ],
          },
        ],
      },
      {
        Component: RequireLogin,
        children: [
          {
            Component: RequireOrganization,
            children: [
              {
                Component: ChatSession,
                children: [
                  {
                    // A call goes on while the user moves from page to page.
                    Component: CallArea,
                    children: [
                      {
                        Component: AppLayout,
                        children: [
                          { ErrorBoundary: ErrorView, children: APP_PAGES },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

/** The router of the browser. */
export const router = createBrowserRouter(routes);
