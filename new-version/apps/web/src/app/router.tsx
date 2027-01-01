import { ErrorView } from "@peyam/ui/components/error-view";
import { LoadingView } from "@peyam/ui/components/loading-view";
import { NotFoundView } from "@peyam/ui/components/not-found-view";
import { createBrowserRouter, Navigate, type RouteObject } from "react-router";
import { loadAccountPage } from "@/features/account";
import { loadAdministrationPage } from "@/features/administration";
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
import { loadCallsPage } from "@/features/calls";
import {
  loadConversationsLayout,
  loadNoConversationPage,
} from "@/features/conversations";
import {
  ChatSession,
  ForgetsOtherPeople,
  loadConversationPage,
} from "@/features/messages";
import { loadRecordingsPage } from "@/features/recordings";
import {
  loadNoOrganizationPage,
  RequireNoOrganization,
  RequireOrganization,
} from "@/features/shell";
import { AppLayout } from "./layouts/app-layout";
import { FILLS_A_PHONE } from "./layouts/fills-a-phone";
import { AuthLayout } from "./layouts/auth-layout";
import { PageArea } from "./layouts/page-area";

/** The pages before the login. */
const PUBLIC_PAGES: RouteObject[] = [
  { path: "sign-in", lazy: loadSignInPage },
  { path: "sign-up", lazy: loadSignUpPage },
  { path: "verify-email", lazy: loadVerifyEmailPage },
  { path: "forgot-password", lazy: loadForgotPasswordPage },
  { path: "reset-password", lazy: loadResetPasswordPage },
  { path: "two-factor", lazy: loadTwoFactorPage },
  { path: "accept-invitation", lazy: loadAcceptInvitationPage },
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
        children: [{ index: true, lazy: loadAdministrationPage }],
      },
      {
        path: "recordings",
        element: <RequirePermission permission="recording:read" />,
        children: [{ index: true, lazy: loadRecordingsPage }],
      },
      { path: "account", lazy: loadAccountPage },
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
      {
        Component: AuthLayout,
        children: [
          { ErrorBoundary: ErrorView, children: PUBLIC_PAGES },
          {
            Component: RequireLogin,
            children: [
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
];

/** The router of the browser. */
export const router = createBrowserRouter(routes);
