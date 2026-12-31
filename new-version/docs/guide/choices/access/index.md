# Access

**Choice, per app** of type `backend`. Who can call it. Setting: `access:` in [`project.yml`](../../project-file.md): `public` (default), `private` or `isolated`.

## How it works

A backend runs in a private network, together with the databases. Nothing from outside gets in there, except through Caddy, the gateway. So whether the world can
call a backend depends on one thing: whether Caddy has a **route** to it.

```mermaid
flowchart LR
  browser["Browsers, phones,<br/>customers' programs"] --> caddy["Caddy"]
  subgraph private["Private network"]
    caddy -->|"a route"| api["api<br/>access: public"]
    api -->|"http://reports:8000"| reports["reports<br/>access: private"]
  end
  caddy -.-x|"no route"| reports
```

Many backends are only helpers: one makes PDFs, one reads documents, one works out prices. Only another app of the project asks them. A route to such an app would bring
nothing, and everybody on the internet could try it out.

## ACCESS-01 Which one

| Option | Pick it when |
|---|---|
| `public` | Browsers, phones or programs of customers call it |
| `private` | Only other apps of this project call it |
| `isolated` | The same, and it opens files or web pages that come from strangers |

An app that has the login, or an API for customers, is always `public`. When only a few addresses of a public app are for other services, they go under `/v1/internal/`
(SYNC-REST-01b), and the app stays `public`.

## ACCESS-02 What a private app gets

`guide init` and `guide update` do this in the files of `infra/`:

- **ACCESS-02a** Caddy has no route to it, and web apps don't learn its address ([SEC-CALL-01a](../../rules/security/service-calls.md)).
- **ACCESS-02b** The other backends still get its address inside the network, as `REPORTS_URL` ([DISC-02a](../service-discovery/index.md)).
- **ACCESS-02c** In the full stack on a developer's computer, it has a port for that computer only (`127.0.0.1`), because an API that runs outside Docker has to reach it. On a server it has none.
- **ACCESS-02d** It doesn't get the settings for browsers, such as `CORS_ORIGINS`.

## ACCESS-03 Private is not yet safe

- **ACCESS-03a** Whoever breaks into one container reaches the private apps too. So a private app that handles money, personal data or administration also checks who calls it (SEC-CALL-01b),
  with a secret for each caller (SEC-CALL-04).
- **ACCESS-03b** It checks its input like a public one.
- **ACCESS-03c** The project removes the secrets that the app doesn't need from its `environment` in the Compose files, such as those of the file storage or the emails. The guide can't know which ones it uses.

## ACCESS-04 Changing it

From `private` to `public`: first check that every address asks for a login and a permission, then change `project.yml` and run `guide update`. On the server, the app then needs its `<NAME>_HOST`.
From `public` to `private`: look into the gateway's log first whether somebody outside still calls it.

## ACCESS-05 An app that opens what strangers send

A document, a picture or a web page can be made so that the program that opens it does what an attacker wants. That happens again and again, also to well-known programs such as LibreOffice, ImageMagick
and PDF readers. A virus scan doesn't find it when it is new. So we expect that this app is taken over one day, and make sure that it then has **nothing worth taking**.

```mermaid
flowchart LR
  subgraph default["The project's network"]
    api["api"] --- db[("postgres")] & files[("seaweedfs")]
  end
  subgraph own["The app's own network, without the internet"]
    reader["reader<br/>access: isolated"]
  end
  api -->|"the file"| reader
  reader -->|"the text"| api
```

- **ACCESS-05a** Opening such files is a small backend of its own, `access: isolated`, and never a part of the API. It needs `database: none`.
- **ACCESS-05b** The caller **sends the file and gets the result**. The app doesn't get a key for the storage, nor a link with which it could write something.
- **ACCESS-05c** `guide update` writes the rest into the Compose files: a network that only this app and the other backends share, on a server without a way to the internet; no secrets; a file system on which
  it can only write to `/tmp`; no rights of an administrator; and a limit for its processes. ACCESS-02 holds too.
- **ACCESS-05d** Its answers are input from strangers as well. The caller checks them ([SEC-IO](../../rules/security/input-and-output.md)), and gives up after a time that fits the work (DES-CALL).
- **ACCESS-05e** `/tmp` is in memory and counts for its `memory` limit, which must have room for the largest file. The app deletes what it wrote after each file.
- **ACCESS-05f** It sends no telemetry: there is no way out. Its log is read by Docker as usual, and the caller measures how long it takes.
- **ACCESS-05g** An app that has to **load** web pages needs the internet. Take `internal: true` off its network in the Compose file, and write an ADR that names this rule. It follows
  SEC-IO-06, so that nobody sends it to an address inside.

**With Coolify** the own network isn't enough: Coolify puts every service of a Compose file into one more network, which all of them share and which reaches the internet. There the app is protected by what
it doesn't have (no secrets, nowhere to write), and by the logins of everything else. So on Coolify nothing in the project may answer without a login. The guide's databases ask for one, and SeaweedFS
opens only the part that does (DEP-FILE-04f). When the files are really dangerous, pick `deployment: compose`.

## Enforcement

`guide check` fails when a private app has a route in a project's Caddyfile, or publishes a port on a server.

Checked (2026-12-26): in Docker, an isolated app reached the API, and neither the internet, the storage nor its own disk. That Coolify adds its network was read in its source, not tried.

Checked (2026-12-25): the generated files of a project with a private backend, and Caddy 2.11.9 reading such a Caddyfile. Not checked: a deployment on a real server.
