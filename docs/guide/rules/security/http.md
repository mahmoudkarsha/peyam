# HTTP Security

Part of [Security](index.md). How requests reach the apps (Caddy → app, with or without a proxy in front) is in
[DEP-GW-07](../infrastructure/gateway-caddy.md).

## SEC-HTTP-01 HTTPS only

Every public address is HTTPS, and HTTP is redirected to it. Who handles the certificate depends on where the app
runs: Caddy, a proxy in front of it (DEP-GW-07a), or the provider that serves the files.

## SEC-HTTP-02 Security headers on every site

On a server, the project's Caddy sets them for every site, from the `(security-headers)` snippet in
`infra/docker/caddy/Caddyfile`, which `guide update` writes. On Cloudflare, the app's `_headers` file does
(DEP-CLOUDFLARE-02):

| Header | Value | Why |
|---|---|---|
| `Strict-Transport-Security` | `max-age=31536000` | Browsers use HTTPS only for a year; ignored on plain-HTTP localhost |
| `X-Content-Type-Options` | `nosniff` | Browsers don't guess file types |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Full URLs (with IDs) don't leak to other sites |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` | Features the app doesn't use are off; an app that uses one allows it for itself (`camera=(self)`) |
| `Server` | removed | Doesn't advertise the server software |

**An app that needs one of these features**, such as the microphone, says so on its line in `project.yml`: `browser-features: [microphone]`. The options are `microphone`, `camera`, `geolocation`, `payment`
and `live-connection`, a WebSocket to the project's backends, which `connect-src` below then allows. `guide update` writes it into the Caddyfile, for this app alone. Nobody edits the Caddyfile for it. With
`deployment: cloudflare`, the same is written into `_headers` by hand.

## SEC-HTTP-03 Content Security Policy

- **SEC-HTTP-03a** APIs: `default-src 'none'; frame-ancestors 'none'` (they return data, never
  pages).
- **SEC-HTTP-03b** Web apps: only their own origin, plus the exact origins they talk to:

  ```text
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;
  connect-src 'self' <api origin> <glitchtip origin>; object-src 'none'; base-uri 'self';
  form-action 'self'; frame-ancestors 'none'
  ```

- **SEC-HTTP-03c** Scripts never get `'unsafe-inline'` or `'unsafe-eval'`. Vite's production build
  needs neither; the runtime config is a file, `/config.js` (DEP-GW-05), not an inline script.
  Styles may keep `'unsafe-inline'`, which many UI libraries need.
- **SEC-HTTP-03e** Origins that differ per environment come from environment variables
  (`{$API_ORIGIN}`), like the hosts (DEP-GW-03).

## SEC-HTTP-04 CORS

- **SEC-HTTP-04a** CORS is turned on only for an API that a browser calls from another origin. That is every API with a web app, because each has an address of its own
  (DEP-GW-03). An API that only phones or other servers call needs none.
- **SEC-HTTP-04b** When on, allowed origins are an exact list per environment, from config
  (`CORS_ORIGINS=https://shop.example.com`). Never `*` when the request carries cookies or
  credentials, and never an origin echoed back from the request.
- **SEC-HTTP-04c** CORS is set in the app (it knows its routes), not in Caddy. The only exception is the fixed answer "too much load" when the app itself gives none (PROD-LOAD-04c):
  every site may read it, because it says nothing.
- **SEC-HTTP-04d** The generated Compose files set `CORS_ORIGINS` to the addresses of the project's websites, separated by commas.
- **SEC-HTTP-04e** The web app sends the login cookie along (API-GEN-05f). The browser gives it the answer only when the API allows that
  (`Access-Control-Allow-Credentials: true`), and lets it read `Retry-After` only when that is named:

  | Stack | Setup, with the list from `CORS_ORIGINS` |
  |---|---|
  | NestJS | `app.enableCors({ origin: [...corsOrigins], credentials: true, exposedHeaders: ["Retry-After"] })` |
  | FastAPI | `CORSMiddleware` with `allow_origins=…`, `allow_credentials=True`, `allow_methods=["*"]`, `allow_headers=["*"]`, `expose_headers=["Retry-After"]` |
  | Spring Boot | The bean `corsConfigurationSource`, with `setAllowedOrigins(…)`, `setAllowCredentials(true)`, `setAllowedMethods(List.of("*"))`, `setAllowedHeaders(List.of("*"))` and `setExposedHeaders(List.of("Retry-After"))` |

## SEC-HTTP-05 Cookies

Any cookie an app sets is `Secure`, `HttpOnly` unless the frontend's JavaScript must read it, and
`SameSite=Lax` (or `Strict`). Session cookies have no `Domain` attribute, so they stay on the exact
host that set them. A web app and an API under the same domain (`app.example.com`, `api.example.com`) are one site, so
`SameSite` cookies work between them, also when they run in different places (DEP-RUN-02).

## SEC-HTTP-06 CSRF

An API that accepts cookies as proof of who the caller is protects every state-changing request
(`POST`, `PUT`, `PATCH`, `DELETE`): it rejects a request whose `Origin` header is missing or not in
its allowed list, or it requires a CSRF token. An API that reads credentials only from the
`Authorization` header needs neither.

## SEC-HTTP-07 Rate limits

- **SEC-HTTP-07a** Endpoints open to abuse have a rate limit in the app: anything that checks a
  credential or sends a message (log-in, sign-up, password reset, verification codes), expensive
  searches and exports, and uploads (how many and how large: [DEP-FILE-13](../../choices/storage/uploads.md)).
- **SEC-HTTP-07b** Limits are keyed on the client IP, which the app gets from the forwarded headers
  (DEP-GW-07d), and on the account when there is one.
- **SEC-HTTP-07c** Over the limit, the response is `429` with code `RATE_LIMITED` (DES-ERR-03b) and
  a `Retry-After` header.

  | Stack | Library |
  |---|---|
  | NestJS | `@nestjs/throttler` |
  | FastAPI | `slowapi` |
  | Spring Boot | Bucket4j |

- **SEC-HTTP-07d** Health endpoints are never rate limited (OBS-HEALTH-03b).

*Checked with Caddy 2.11 behind a plain-HTTP setup like DEP-GW-07: the API site returned exactly
the five headers above with its CSP and no `Server` header, and the web site returned the CSP with
`connect-src` filled from the environment. The app-side settings (CORS, cookies, rate limits) were
not run.*
