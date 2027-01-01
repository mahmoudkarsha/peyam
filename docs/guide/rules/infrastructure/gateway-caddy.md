# Gateway: Caddy

Part of [Infrastructure and Deployment](index.md).

## DEP-GW-01 Caddy, always

[Caddy](https://caddyserver.com/) is our only reverse proxy and static file server: for routing,
security headers and serving frontends. No nginx, Apache or Traefik in our own configs. What a server
has in front of it is not part of the project (DEP-GW-07).

## DEP-GW-02 Locally, Caddy is the front door

- In `infra/docker/compose.yml`, the `caddy` service is the only one with published ports; every
  app is reached through it.
- Its config is `infra/docker/caddy/Caddyfile`. `guide update` writes it, with a site for every app (DEP-LOCAL-09).

## DEP-GW-03 Hosts come from environment variables

Site addresses are environment variables, so the same Caddyfile works everywhere:

```caddyfile
{$API_HOST} {
	import busy                # the answer when the app gives none (PROD-LOAD-04c)
	encode zstd gzip
	reverse_proxy api:3000 {
		import until-ready     # waits while the app is replaced (PROD-STOP-03)
	}
}

{$WEB_HOST} {
	import busy-page
	reverse_proxy web:8080 {
		import until-ready
	}
}
```

| Where | `API_HOST` | What Caddy does |
|---|---|---|
| Local | `http://localhost:<port>` | Plain HTTP |
| Server, HTTPS handled in front of Caddy | `http://api.example.com` | Plain HTTP: `http://` keeps it from asking for a certificate |
| Server, Caddy reached directly | `api.example.com` | Gets the certificate, and redirects HTTP to HTTPS |

## DEP-GW-04 Frontends are Caddy images

Every frontend that runs on a server (React, the docs app) is a small Caddy image serving the built
files. `guide update` writes its `Dockerfile` and `Caddyfile` (DEP-IMG-08). The part that serves the files of a React app:

```caddyfile
	handle /assets/* {
		@exists file
		header @exists Cache-Control "public, max-age=31536000, immutable"
		file_server
	}
	handle {
		header Cache-Control "no-cache"
		try_files {path} /index.html
		file_server
	}
```

- Files in `/assets/` have a hash in their name, so they never change and browsers keep them for a year.
- Everything else is `no-cache`: the browser asks each time whether its copy is still the newest. That includes every page of
  a single-page app (`/`, `/orders/1`), which are all `index.html`. If a browser kept an old one, it would look for scripts that the
  new release doesn't have.
- A missing file in `/assets/` is a 404, never `index.html`.

## DEP-GW-05 Build once, configure at runtime

A frontend image is the same in every environment. Settings that differ, such as the address of the API, are in `/config.js`. The app's
own Caddy answers it from environment variables, and on Cloudflare a small Worker does. The app
reads `window.__CONFIG__`, in one place (REACT-STR-10), so nothing of one environment is in the build:

```js
window.__CONFIG__ = { "apiUrl": "https://api.example.com", "environment": "production" };
```

`index.html` loads it before the app: `<script src="/config.js"></script>`. On a developer's computer, `public/config.js` has the local addresses. On a server,
Caddy answers `/config.js` before it looks for that file.

A backend's address has the name of its folder: `apps/api` is `apiUrl`, from the variable `API_URL`. Every visitor can read them, so a secret
never goes here (SEC-CALL-05).

A public setting of your own, such as the address of the privacy policy, goes the same way: into the answer for `/config.js` in the app's `Caddyfile`, into
`public/config.js`, and its variable into the app's service in each Compose file.

## DEP-GW-06 Security headers

Caddy sets the security headers and Content Security Policy of every site, as
[SEC-HTTP-02 and 03](../security/http.md) say, from the snippets at
the top of the Caddyfile.

## DEP-GW-07 On a server, Caddy works alone or behind a proxy

```text
internet ──> [ a proxy that handles HTTPS, if there is one ] ──> caddy (the project's gateway) ──> apps
```

- **DEP-GW-07a** Every public address is HTTPS. Either the proxy in front of Caddy handles it, as with Coolify, or
  Caddy does it itself. The hosts decide (DEP-GW-03), and the [deployment](../../choices/deployment/index.md) option says
  which one is usual.
- **DEP-GW-07b** The `caddy` service does the same as locally: routing to apps, security headers (DEP-GW-06,
  SEC-HTTP), and the addresses of Grafana and GlitchTip when the project brings its own (OBS-OWN-02).
- **DEP-GW-07c** Caddy believes the client address in forwarded headers only when it comes from a proxy it was told
  to trust. Without a proxy it trusts nobody, because then a visitor could send a false address:

  ```caddyfile
  {
  	servers {
  		trusted_proxies static {$TRUSTED_PROXIES:127.0.0.1/32}
  		trusted_proxies_strict
  	}
  }
  ```

  Behind a proxy on the same server, `TRUSTED_PROXIES` is `private_ranges`. A visitor can also send the header, and some proxies only add to it:
  `<false address>, <real address>`. With `trusted_proxies_strict`, Caddy reads it from the end and takes the real one. *Tried with Caddy 2.11.9: without
  that line, it took the false one.*

- **DEP-GW-07d** Apps trust the forwarded headers from Caddy, and only from it (`trust proxy` in
  NestJS, `--proxy-headers --forwarded-allow-ips` in uvicorn,
  `server.forward-headers-strategy=native` in Spring Boot), so rate limits and logs use the real
  client IP. On a server, the platform's proxy stands before Caddy: trust the private addresses that both have, and not a number of proxies,
  which differs between a server and a developer's computer.
- **DEP-GW-07e** A page that shows the project's databases is only reachable through Caddy, behind a password
  ([database viewers](../../choices/db-viewer/index.md)).
- **DEP-GW-07f** The gateway MAY also look for attacks. It then logs them and changes nothing
  ([attack detection](../../choices/attack-detection/index.md)).
- **DEP-GW-07g** Its log never has the query of an address or a header. Normal requests aren't logged at all, but when an app dies in the middle of
  an answer, Caddy writes down the whole request. It hides `Cookie` and `Authorization` by itself, and nothing else: a token in the address and an API key
  were in the log. The `log` part at the start of the `Caddyfile` removes them (tried 2026-12-25 with Caddy 2.11.9).
