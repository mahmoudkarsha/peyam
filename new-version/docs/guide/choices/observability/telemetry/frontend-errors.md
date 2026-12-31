# Frontend and Mobile Errors

Part of [What is collected](index.md).

## How it works

Backends run on our servers, so the Collector receives their data. React and Flutter code runs on
users' devices: an error there is invisible unless the app sends it somewhere. So each client has:

- an SDK that catches crashes and unhandled errors and sends them with the release version, the
  browser or device, and the steps before the error (breadcrumbs), and
- its **source maps** (React) or **symbol maps** (Flutter) uploaded at build time, so a minified
  stack trace (`index-a1b2.js:1:28374`) is shown as `orders-page.tsx:42`.

We use **GlitchTip**: a light, self-hosted error tracker that accepts the Sentry SDKs. It groups
repeated errors into one issue ("340 times since 1.4.0") and alerts on them.

## OBS-FE-01 Every client reports to GlitchTip

| Client | SDK |
|---|---|
| React | `@sentry/react` |
| Flutter | `sentry_flutter` |

- **OBS-FE-01a** One GlitchTip can serve many projects. Its **organization** is the project
  (`name` in `project.yml`, OBS-RES-01) and each client app is a **project** in it (`web`,
  `mobile`), with its own DSN. With `observability: in-project` it runs next to the apps, with `external` it is part
  of the stack.
- **OBS-FE-01b** In a web app, the DSN and the environment come from `/config.js`, like every setting that differs per environment
  ([DEP-GW-05](../../../rules/infrastructure/gateway-caddy.md)). The same build then runs on staging and in production. A mobile app has no
  server to ask, so there they are built in (`--dart-define=GLITCHTIP_DSN=…`). The DSN isn't a secret: it only allows
  sending events. Without it, the SDK stays off, as in local development. With `MONITORING_OFF=true`, `/config.js` has an empty one
  ([OBS-CHOICE-02](../index.md#obs-choice-02-a-server-can-switch-it-off)).
- **OBS-FE-01d** The site's Content Security Policy allows GlitchTip's address in `connect-src` (`GLITCHTIP_ORIGIN` in Caddy, a line in
  `_headers` on Cloudflare). Without that, the browser blocks every report, and nobody notices.
- **OBS-FE-01c** Backends don't use GlitchTip. Their errors are in logs and traces (OBS-LOG,
  OBS-TRC).

## OBS-FE-02 What every event carries

| Setting | Value |
|---|---|
| `environment` | `local`, `staging`, `production` (as OBS-RES-01) |
| `release` | `<app>@<version>`: `web@1.4.0`, the version in the app's own file (REL-VER-05), and the same value the source maps are uploaded with |
| User | Only `Sentry.setUser({ id })`: the user's ID, never email or name (OBS-LOG-06) |
| Data about users and their requests | Off. In React `dataCollection`, where everything is **on** without it; in Flutter `sendDefaultPii: false` |
| Labels of what was clicked | Masked. React records every click with the `aria-label`, `title` and `alt` of the element, and those often name a person, a file or an address |
| Sessions | Off: GlitchTip doesn't support them |
| Performance tracing | Off (`tracesSampleRate: 0`) for now: backend traces are in Tempo |

## OBS-FE-03 Report the unexpected, show the expected

- **OBS-FE-03a** Reported: crashes, unhandled errors and rejected promises, render errors, and
  API responses with status 5xx or no response at all.
- **OBS-FE-03b** Not reported: API errors with a code from the catalog and status 4xx
  (`ORDER_ALREADY_SHIPPED`). They are expected; the screen shows the message for that code
  (DES-ERR).
- **OBS-FE-03c** A reported API error carries the backend's `traceId` from the Problem Details
  (OBS-TRC-03c) as the tag `trace_id`, so the GlitchTip issue leads to the backend trace in
  Grafana. For this link, the backend's error handler includes `traceId` in 5xx responses.
- **OBS-FE-03d** Every screen has an error state (TEST-WHAT); reporting an error never replaces
  showing it.

## OBS-FE-04 React setup

`src/app/observability.ts`, imported first in `main.tsx`:

```ts
import * as Sentry from "@sentry/react";
import { appConfig } from "@/shared/config/app-config"; // window.__CONFIG__ (REACT-STR-10)

if (appConfig.glitchtipDsn) {
  Sentry.init({
    dsn: appConfig.glitchtipDsn,
    environment: appConfig.environment,
    release: `web@${__APP_VERSION__}`, // from package.json, by `define` in vite.config.ts: the same in every environment
    // All of this is on by default (OBS-FE-02).
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { allow: ["user-agent"] }, // which browser it was
      httpBodies: [],
      urlQueryParams: false,
    },
    tracesSampleRate: 0,
    integrations: (defaults) => [
      ...defaults.filter((i) => i.name !== "BrowserSession"), // no sessions in GlitchTip
      Sentry.breadcrumbsIntegration({
        dom: {
          // What was clicked, without what its label says: "Actions for jane@example.com"
          maskAttribute: (name, value) => (["aria-label", "title", "alt"].includes(name) ? "…" : value),
        },
      }),
    ],
  });
}
```

```tsx
// main.tsx
createRoot(document.getElementById("root")!, {
  onUncaughtError: Sentry.reactErrorHandler(),
}).render(
  <Sentry.ErrorBoundary fallback={<CrashScreen />}>
    <App />
  </Sentry.ErrorBoundary>,
);
```

React Router catches the errors of pages itself, to show its own error view
([REACT-PAGE-05](../../stack/react/pages.md)). The boundary above never sees them, so they are reported here:

```tsx
// app.tsx
<RouterProvider router={router} onError={(error) => Sentry.captureException(error)} />
```

API errors are reported in one place, the TanStack Query cache, following OBS-FE-03:

```ts
new QueryClient({
  queryCache: new QueryCache({ onError: reportIfUnexpected }),
  mutationCache: new MutationCache({ onError: reportIfUnexpected }),
});
```

`reportIfUnexpected` (in `src/shared/errors/`) calls `Sentry.captureException` with the
`trace_id` tag for 5xx and network errors, and does nothing for 4xx and for
`OVERLOADED`, which the backend reports itself (PROD-LOAD-04e).

## OBS-FE-05 React source maps

1. Vite builds hidden source maps: `build: { sourcemap: "hidden" }` (the `.map` files are
   written, but the JavaScript doesn't point to them).
2. The GlitchTip CLI gives each script and its map the same ID (`sourcemaps inject`). This changes the script, so it happens in the
   build, before the files go into the image.
3. The maps are uploaded, and never served: the final image doesn't contain them.

A web app that runs in a container is built in its `Dockerfile`. An extra stage there hands out the files with their maps. The guide's `Dockerfile` has it
when the project sends telemetry (DEP-IMG-08):

```dockerfile
# at the end of the build stage
RUN pnpm build && SENTRY_URL=http://localhost pnpm exec glitchtip-cli sourcemaps inject ./dist

FROM scratch AS sourcemaps
COPY --from=build /app/dist /

FROM build AS site
RUN find dist -name '*.map' -delete

# in the final stage
COPY --from=site /app/dist /srv
```

After the images are pushed (DEP-CI-03), the CI or `release.sh` runs
[`scripts/upload-source-maps.sh`](../../../../../scripts/upload-source-maps.sh). For every web app with this stage, it does:

```sh
docker build --target sourcemaps --output type=local,dest=dist/source-maps/web -f apps/web/Dockerfile .
pnpm --dir apps/web exec glitchtip-cli sourcemaps upload "$PWD/dist/source-maps/web" --release "web@$VERSION" --org shop --project web
```

- Nothing is built a second time: Docker still has the result of the build that made the image. So it runs on the same computer.
- In GlitchTip, the organization has the name of the project (`shop`), and the project the name of the app's folder (`web`). `VERSION` is the one in
  the app's `package.json`, which the app reports too.
- It needs `SENTRY_URL` and `SENTRY_AUTH_TOKEN`, a token with the scope `project:releases`. A CI has them in its store (DEP-CI-05), your computer
  in `.env.glitchtip` (example). Without them, it says that nothing was uploaded, and goes on.
- `glitchtip-cli` is the dev dependency `@glitchtip/cli` of the web app. `inject` contacts no server, but doesn't start without an address, so the build gives it any.
- The maps are deleted in a stage of their own. Deleted in the final stage, they would still be in one of the image's layers.
- On Cloudflare there is no image: run `inject`, `upload` and the `find … -delete` on `dist` between `pnpm build` and
  `wrangler deploy`.

## OBS-FE-06 Flutter setup

```dart
// lib/main.dart
Future<void> main() async {
  const dsn = String.fromEnvironment('GLITCHTIP_DSN'); // from config/production.json (DEP-APK-03)
  await SentryFlutter.init(
    (options) {
      options.dsn = dsn; // empty: the SDK stays off
      options.environment = const String.fromEnvironment('ENVIRONMENT', defaultValue: 'local');
      options.release = 'mobile@${const String.fromEnvironment('APP_VERSION')}';
      options.sendDefaultPii = false;
      options.enableAutoSessionTracking = false; // no sessions in GlitchTip
      options.tracesSampleRate = 0;
    },
    appRunner: () => runApp(
      ProviderScope(
        observers: [ErrorReportingObserver()],
        retry: retryFailedLoad, // FLUTTER-SCREEN-05
        child: const App(),
      ),
    ),
  );
}
```

`SentryFlutter.init` catches Flutter framework errors and uncaught async errors. Riverpod errors
(a failed `AsyncNotifier` build) go through one observer, which applies OBS-FE-03:

```dart
// lib/shared/errors/error_reporting_observer.dart (Riverpod 3)
final class ErrorReportingObserver extends ProviderObserver {
  @override
  void providerDidFail(ProviderObserverContext context, Object error, StackTrace stackTrace) {
    if (error is ApiError) return; // reported where the call failed, below
    Sentry.captureException(error, stackTrace: stackTrace);
  }
}
```

Failed calls to the API are reported by dio's interceptor, because forms and lists catch them and Riverpod never sees those
([FLUTTER-FORM-04](../../stack/flutter/forms.md)). It leaves out refusals (4xx) and cancelled calls:

```dart
// where the dio of the generated client is made
dio.interceptors.add(
  ApiErrorInterceptor(
    report: (error) => Sentry.captureException(
      error,
      stackTrace: error.stackTrace,
      withScope: (scope) => scope.setTag('trace_id', error.traceId ?? 'none'),
    ),
  ),
);
```

## OBS-FE-07 Flutter symbols

- **OBS-FE-07a** Release builds are not obfuscated (`--obfuscate`, `--split-debug-info` are off),
  so stack traces arrive readable without symbol upload.
- **OBS-FE-07b** A project that needs obfuscation turns it on only after a test upload shows
  GlitchTip turning an obfuscated stack trace back into names
  (`glitchtip-cli dart-symbol-map upload …`). GlitchTip's docs describe this command on the Flutter
  page but not in the CLI reference, so it is proven per project, with an ADR.

*Checked: with `dataCollection` as above, `@sentry/react` 11.29 sent no address of the visitor, hid the page before and kept the name of the browser. A click was reported without its label, and a page's address without what
follows the `?`. It has `reactErrorHandler`, `ErrorBoundary` and a default integration
named `BrowserSession`; Riverpod 3.5's `ProviderObserver.providerDidFail` takes a
`ProviderObserverContext`. `@glitchtip/cli` 1.1 injected the IDs, and doing it twice changed nothing. The
Docker stages were built: the maps came out of `sourcemaps`, and the final image had none. `upload-source-maps.sh` took the maps of exactly the
build that was in the image, without building again, and `glitchtip-cli` 1.1 sent them to a stand-in for GlitchTip. Not run: an upload to a real GlitchTip, the Flutter symbol commands, and the two calls of Sentry in Flutter. That the interceptor reports only what nobody expects was tested without Sentry.*
