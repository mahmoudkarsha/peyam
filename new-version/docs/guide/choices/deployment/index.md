# Deployment

**Choice, per app.** Where the app runs. Setting: `deployment:` of each `backend`, `web` and `docs-site` in
[`project.yml`](../../project-file.md).

| Option | For | Choose it when |
|---|---|---|
| [`coolify`](coolify.md) (default) | All three | [Coolify](https://coolify.io/) manages the server |
| `compose` | All three | Any other server that runs Docker Compose |
| `cloudflare` | `web`, `docs-site` | The app is only files, and should be fast everywhere without a server |
| `github-pages` | `docs-site` | The docs are public, and may cost nothing |
| `none` | All three | It isn't deployed yet |

Phone apps and libraries have no `deployment`. They reach people through a store, as a file, or from the package
registry.

## How it works

One project can use several options at the same time, because its apps need different things:

```yaml
apps:
  apps/api:   { type: backend, …, database: postgres, deployment: coolify }
  apps/web:   { type: web, …, deployment: cloudflare }
  apps/docs:  { type: docs-site, deployment: github-pages }
```

The options are of two kinds, and that decides which rules an app has to follow:

- **On a server** (`coolify`, `compose`), the app runs as a container, from an image. A backend needs this, because
  its code must be running to answer a request. Everything around it is in the project too: the database, the backups,
  the gateway.
- **As files** (`cloudflare`, `github-pages`), nothing of ours runs. The app was built into HTML, JavaScript and
  CSS, and the provider hands out those files. The code runs in the user's browser.

| Rules | On a server | As files |
|---|---|---|
| [Images](../../rules/images/index.md) (DEP-IMG) | ✅ | — |
| [Servers](../../rules/infrastructure/servers.md) (DEP-SRV), [gateway](../../rules/infrastructure/gateway-caddy.md) (DEP-GW) | ✅ | — |
| [Databases](../database/index.md), [file storage](../storage/index.md), [backups](../../rules/backups/index.md), [migrations](../../rules/migrations/index.md) | ✅ | — |
| Security headers ([SEC-HTTP-02](../../rules/security/http.md)) | From Caddy | From a file in the app; not possible on GitHub Pages |
| [Releases](../../rules/releases/index.md), [secrets](../../rules/security/secrets.md) | ✅ | ✅ |

The guide says what is in the **project**. How the server is set up (its users, folders and firewall, other projects on
it, who renews its certificates) is not part of it.

## DEP-RUN-01 One place per app

- **DEP-RUN-01a** An app has one `deployment`, the same for staging and production. The two differ only in their
  settings and version.
- **DEP-RUN-01b** The databases, file storage and backups of a backend are deployed with it, in the same Compose file.
  A database is never reached over the internet ([SEC-CALL-03](../../rules/security/service-calls.md)).
- **DEP-RUN-01c** Another place (Kubernetes, another provider) needs an ADR.

## DEP-RUN-02 Apps in different places share a domain

Apps that belong together are under one domain that the project owns, such as `app.example.com` and
`api.example.com`, also when they run in different places. Browsers see them as one site, so login cookies work. An
address of the provider, such as `shop.workers.dev`, is another site for the browser, and many browsers block
cookies between sites.

The API then allows exactly those web addresses ([SEC-HTTP-04](../../rules/security/http.md)).

## DEP-RUN-03 A person deploys

CI never deploys (DEP-CI-06). A person deploys each app that changed, as its option says. When a release changes the
API and the web app together, the API goes first: it still works with the old web app, but the new web app may need
the new API.
