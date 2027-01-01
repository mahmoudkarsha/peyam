# Public docs

Part of [Documentation](index.md).

Docs for people **outside** the team (customers, API consumers, SDK users) are published by a
docs app. Docs for the team stay in the repo, where they are versioned with the code, need no
login, and stay readable during an outage.

## DOC-PUB-01 What is public and what stays in the repo

| Public (docs app) | Repo only (never published) |
|---|---|
| Tutorials: first steps for users | `README.md` files (repo, apps, packages, features) |
| How-to guides: tasks users want to do | `docs/getting-started.md` (developer setup) |
| API reference, generated from `contracts/openapi.yaml` | `docs/architecture.md` and app architecture docs |
| SDK reference, generated from doc comments | ADRs (`docs/adr/`) |
| Explanation: product concepts, authentication, rate limits, webhooks, error model | Runbooks (`docs/runbooks/`) and incidents (`docs/incidents/`) |
| Error code catalogue (what each code means for the caller) | Deployment docs, environments, infrastructure |
| Public changelog | Internal and admin API endpoints |

- **DOC-PUB-01a** Never published: hostnames, infrastructure details, internal endpoints, security
  internals, incident details, anything from `docs/`.
- **DOC-PUB-01b** Internal API operations are marked `x-internal: true` in the OpenAPI contract and
  left out of the public API reference ([API-PUB](../api/public-and-internal.md)).

## DOC-PUB-02 One docs app, built with VitePress

- A project with outside readers MUST have a docs app at `apps/docs`, built with
  [VitePress](https://vitepress.dev/). Since public docs must change on the same branch as the code
  they describe, such a project is a monorepo (STR-01).
- Diagrams are Mermaid (DOC-DIA-01), rendered with `vitepress-plugin-mermaid`.
- Search uses VitePress local search (`search: { provider: 'local' }`).
- The docs app has its own URL (`docs.<domain>`) and its own `deployment` in `project.yml`: a server, where it is a
  Caddy image (DEP-GW-04), or [Cloudflare or GitHub Pages](../../choices/deployment/index.md).

## DOC-PUB-03 Organized with Diátaxis

Every page is exactly one of the four [Diátaxis](https://diataxis.fr/) types, and lives in that
type's folder:

```
apps/docs/
├── .vitepress/config.ts        # nav, sidebar, Mermaid plugin, search
├── index.md                    # home page
├── tutorials/                  # learning: "build your first integration"
├── how-to/                     # tasks: "handle webhooks", "paginate results"
├── reference/                  # facts: API, SDKs, error codes, limits
│   ├── api/                    #   generated from contracts/openapi.yaml
│   └── errors.md
├── explanation/                # understanding: concepts and design
├── changelog.md                # public changelog
└── public/                     # static files; generated SDK reference goes here at build time
```

| Type | Answers | Example |
|---|---|---|
| Tutorial | "Teach me" | Your first order in 10 minutes |
| How-to | "How do I…?" | How to retry failed webhooks |
| Reference | "What exactly is…?" | `POST /orders`, error `QUOTA_EXCEEDED` |
| Explanation | "Why / how does it work?" | How idempotency keys work |

A page that mixes types is split. No other top-level content folders.

## DOC-PUB-04 Reference is generated, never written by hand

- **API reference:** generated from `contracts/openapi.yaml` during the docs build (for example
  with `vitepress-openapi`). Descriptions are written in the contract, not in the docs app.
- **SDK reference:** generated from doc comments ([code documentation](code-documentation.md)) by each language's standard tool,
  during the docs build, into `public/reference/sdk/<language>/`:

  | SDK language | Tool |
  |---|---|
  | TypeScript | TypeDoc |
  | Python | pdoc (`--docformat google`) |
  | Java | Javadoc |
  | Dart | dartdoc |

- Generated output is not committed (STR-11b) and is listed in `.gitignore`.

## DOC-PUB-05 Changes ship with the docs

A change to anything users see (an endpoint, a field, behaviour, an error code, an SDK method)
MUST update the public docs on the same branch. The review checks it (QUAL-REV-03).

## DOC-PUB-06 Code samples are real code

Code samples SHOULD be imported from files that CI compiles or tests (VitePress
`<<< @/snippets/create-order.ts`), not typed into the page, so samples can't silently break.

## DOC-PUB-07 Versions

The docs describe the latest release. When more than one major API version is supported, each
major version gets its own section (`/v1/`, `/v2/`) until the old one is retired.

## DOC-PUB-08 Writing style

Public docs SHOULD follow the
[Google developer documentation style guide](https://developers.google.com/style): second person
("you"), present tense, active voice, one idea per sentence.

## DOC-PUB-09 Enforced in CI

- The docs app builds in CI on every branch. VitePress fails the build on dead links; that setting
  (`ignoreDeadLinks`) MUST NOT be turned on.
- `guide check` fails when `apps/docs` has Markdown pages outside `tutorials/`,
  `how-to/`, `reference/` and `explanation/` (only `index.md` and `changelog.md` may sit at the
  top), when it contains repo-only docs (`adr/`, `runbooks/`, `incidents/`, `architecture.md`), when its
  `package.json` doesn't use `vitepress-plugin-mermaid`, or when `.vitepress/` sets
  `ignoreDeadLinks`.
