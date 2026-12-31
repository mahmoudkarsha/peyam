import { ErrorView } from "@peyam/ui/components/error-view";
import { LoadingView } from "@peyam/ui/components/loading-view";
import { NotFoundView } from "@peyam/ui/components/not-found-view";
import { createBrowserRouter, type RouteObject } from "react-router";
import { loadAccountPage } from "@/features/account";
import {
  loadForgotPasswordPage,
  loadSetPasswordPage,
  loadSignInPage,
  loadTwoFactorPage,
  RequireSuperAdmin,
} from "@/features/authentication";
import { loadOverviewPage } from "@/features/shell";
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
