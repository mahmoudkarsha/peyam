# Tiers

**Choice, per project.** Setting: `tier:` in [`project.yml`](../../project-file.md). There is no default,
and without `project.yml` `guide check` stops with an error.

| Tier | What it is |
|---|---|
| **prototype** | An experiment or throwaway: no real users, no real data |
| **production** | Anything real users touch or real data flows through |

## CLS-TIER-01 What each tier must follow

| Rules | Prototype | Production |
|---|---|---|
| Repository structure, features and layers (STR-*, stack structure rules) | MUST | MUST |
| Code style, naming, lint, doc comments (DOC-CODE-*, stack lint rules) | MUST | MUST |
| Repo README, getting started, app and package READMEs (DOC-REPO-*, DOC-START-*, DOC-APP-*) | MUST | MUST |
| Feature READMEs (DOC-FEAT-*) | MAY | MUST |
| Architecture docs and diagrams (DOC-DIA-*) | MAY | MUST |
| `DESIGN.md` of web and mobile apps (UI-05, FLUTTER-UI-06). The rest of the styling rules hold for both | MAY | MUST |
| ADRs (DOC-ADR-*) | MAY | MUST |
| Runbooks (DOC-RUN-*) | Not needed | MUST for deployed types |
| Public docs (DOC-PUB-*) | Not needed | MUST when there are outside readers |
| Releases: version numbers, changelog, release steps (REL-*) | Not needed | MUST |
| Tests | SHOULD cover business rules; no coverage gate | MUST, with the coverage gates ([TEST-COV-01](../../rules/testing/coverage.md)) |
| Local infrastructure hygiene: compose file places, `127.0.0.1` ports, pinned images, Dockerfile rules (DEP-INFRA-04, DEP-LOCAL-01, DEP-IMG-01, DEP-IMG-05) | MUST when containers are used | MUST |
| Full local stack, image pipeline, servers, migrations, backups (DEP-LOCAL-02 … 08, DEP-IMG-02 … 04, DEP-IMG-06, DEP-SRV-*, DEP-MIG-*, DEP-BAK-*) | Not needed | MUST for deployed types |
| CI runs lint and tests (DEP-CI-01 … 03). `guide check` runs on your computer, in `verify.sh` | MUST | MUST |

What a prototype keeps is what is expensive to fix later (structure, naming, lint). What it skips
is what only matters once someone depends on it.

## CLS-TIER-02 A prototype has no real users and no real data

A project MUST be promoted to production before either of these happens:

- someone outside the team uses it for real (a demo for stakeholders is fine);
- real data goes into it: customer data, personal data, money.

## CLS-TIER-03 Promotion is one branch

Promoting a prototype is one branch (QUAL-REV-01) that sets `tier: production` in `project.yml` and adds everything
the prototype skipped. It merges only when `scripts/verify.sh` passes at production level:

- [ ] Feature READMEs for every feature, with lifecycle diagrams (DOC-FEAT-*, DOC-DIA-05)
- [ ] `docs/architecture.md` and app architecture docs (DOC-DIA-02)
- [ ] `DESIGN.md` for the web and mobile apps (UI-05, FLUTTER-UI-06)
- [ ] ADRs for the decisions made during the prototype that stay (DOC-ADR-02)
- [ ] Tests reaching the coverage gates (TEST-COV-01)
- [ ] For deployed types: full local stack, the server's Compose file, image pipeline, runbooks,
      backups (choices/deployment, rules/backups, DOC-RUN-02)
- [ ] `CHANGELOG.md`, and the first release (REL-VER-02)
- [ ] Public docs, if there are outside readers (DOC-PUB-*)

## CLS-TIER-04 Prototypes don't live forever

A prototype SHOULD be reviewed three months after it starts: promote it, or archive the repo.
