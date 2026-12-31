import * as Sentry from "@sentry/react";
import { appConfig } from "@/shared/config/app-config";

declare const __APP_VERSION__: string;

if (appConfig.glitchtipDsn) {
  Sentry.init({
    dsn: appConfig.glitchtipDsn,
    environment: appConfig.environment,
    release: `operations-console@${__APP_VERSION__}`,
    // Nothing about the user or their requests goes along (OBS-FE-02).
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { allow: ["user-agent"] }, // which browser it was
      httpBodies: [],
      urlQueryParams: false,
    },
    tracesSampleRate: 0,
    integrations: (defaults) => [
      // GlitchTip has no sessions.
      ...defaults.filter(({ name }) => name !== "BrowserSession"),
      // What was clicked, without the names, addresses and files that its label says.
      Sentry.breadcrumbsIntegration({
        dom: {
          maskAttribute: (name, value) =>
            ["aria-label", "title", "alt"].includes(name) ? "…" : value,
        },
      }),
    ],
  });
}
