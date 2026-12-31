# Documentation

How every project is documented: what to write, where it lives, which template it starts from,
and how CI checks it.

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [Repo README](repo-readme.md) | The root `README.md` (Standard Readme) | DOC-REPO-* |
| 2 | [Getting started](getting-started.md) | `docs/getting-started.md`: from clean machine to running apps | DOC-START-* |
| 3 | [App and package READMEs](app-and-package-readmes.md) | READMEs of `apps/*` and `packages/*` (Standard Readme) | DOC-APP-* |
| 4 | [Feature docs](feature-docs.md) | The README of every feature folder | DOC-FEAT-* |
| 5 | [Code documentation](code-documentation.md) | Doc comments and inline comments | DOC-CODE-* |
| 6 | [Public docs](public-docs.md) | The VitePress docs app, and what is public vs repo-only | DOC-PUB-* |
| 7 | [Architecture and diagrams](architecture-and-diagrams.md) | C4 and other Mermaid diagrams | DOC-DIA-* |
| 8 | [Architecture Decision Records](adrs.md) | `docs/adr/` (MADR) | DOC-ADR-* |
| 9 | [Runbooks](runbooks.md) | `docs/runbooks/` | DOC-RUN-* |

The glossary is in [STYLE-NAME-02](../naming/naming.md).

Rule IDs in this topic all have the form `DOC-<AREA>-<NN>`, where `<AREA>` is the key in the
table above: `DOC-REPO-01`, `DOC-CODE-04`, `DOC-DIA-05`. Stack files use `<STACK>-DOC-<NN>` for
their own code-documentation rules (`REACT-DOC-01`).

## Templates

Everything a project copies lives in `templates/`:

| File | Copied to | Rules |
|---|---|---|
| [repo-README.md](../../../../README.md) | `README.md` | DOC-REPO-01 |
| [getting-started.md](../../../getting-started.md) | `docs/getting-started.md` | DOC-START-01 |
| [app-README.md](templates/app-README.md) | `apps/<app>/README.md`, `packages/<package>/README.md` | DOC-APP-01 |
| [feature-README.md](templates/feature-README.md) | `<features>/<feature>/README.md` | DOC-FEAT-01, DOC-DIA-05 |
| [architecture.md](../../../architecture.md) | `docs/architecture.md` | DOC-DIA-02 |
| [app-architecture.md](templates/app-architecture.md) | `apps/<app>/docs/architecture.md` | DOC-DIA-02 |
| [adr.md](templates/adr.md) | `docs/adr/NNNN-<decision>.md` (MADR 4.0.0, unchanged) | DOC-ADR-03 |
| [runbook.md](templates/runbook.md) | `docs/runbooks/<name>.md` | DOC-RUN-01, DOC-RUN-04 |

## Where each document lives

```
<repo>/
├── README.md                                   # 1  repo README
├── docs/                                       #    repo-only, never published
│   ├── getting-started.md                      # 2
│   ├── architecture.md                         # 7  context, containers, key flows
│   ├── adr/0001-<decision>.md                  # 8
│   ├── go-live.md                              #    the checklist before 1.0.0 (PROD-LIVE)
│   ├── incidents/YYYY-MM-DD-<what>.md          #    what went wrong, and why (PROD-DOWN-06)
│   └── runbooks/production-down.md             # 9  opened first; the others next to it
├── apps/
│   ├── <app>/
│   │   ├── README.md                           # 3
│   │   ├── docs/architecture.md                # 7  components, data model or navigation
│   │   └── src/features/<feature>/README.md    # 4  with its lifecycle diagram (7)
│   └── docs/                                   # 6  public docs app (VitePress)
└── packages/<package>/README.md                # 3
```

Doc comments (5) live in the code itself. In a single-app repo there is no `apps/`: the
architecture doc holds every diagram and the repo README is the only README besides the feature
READMEs.

## Enforcement

The `docs` part of [`guide check`](../../project-file.md#enforcement) checks:

- the repo README (1)
- getting started (2)
- app and package READMEs (3)
- every feature README (4), and `docs/personal-data.md` when a feature keeps some (SEC-PII-01)
- the public docs app (6)
- architecture docs and diagrams (7)
- ADRs (8)
- runbooks (9), and the [checklist for going live](../production/going-live.md)

Doc comments (5) are checked by each stack's linter, named in its stack file.
