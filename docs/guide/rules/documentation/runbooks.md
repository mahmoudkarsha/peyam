# Runbooks

Part of [Documentation](index.md).

A runbook tells the person on call what to do when something breaks, step by step, without
needing to know the system.

## How it works

There is one page to open first, whatever is wrong: `production-down.md`. It leads to the few others, which are about work
that is long or rare enough for a page of its own.

```mermaid
flowchart LR
  alert["An alert, or<br/>a client calls"] --> down["production-down.md"]
  down --> lost["server-lost.md"]
  down --> restore["postgres-restore.md"]
  lost --> restore
  lost --> secrets["secret-rotation.md"]
```

The tool writes them for the project's choices, because they are nearly the same everywhere. Only the page about secrets depends on the project, so people
write that one.

## DOC-RUN-01 Every deployed app has runbooks

Every project that deploys something MUST have `docs/runbooks/`, with the files of DOC-RUN-02. A monorepo keeps all runbooks
in the root `docs/runbooks/`, not in its apps.

## DOC-RUN-02 The minimum set

| Runbook | Covers | Who writes it |
|---|---|---|
| `production-down.md` | Every kind of trouble: an app is down, errors, slow, a full disk, a bad release, a backup that is too old ([PROD-DOWN](../production/production-down.md)) | The tool, once |
| `server-lost.md` | Everything back on a new server ([PROD-LOST](../production/lost-server.md)). Only with an app on a server | The tool, once |
| `<database>-restore.md` | Restoring one kind of database from a backup (DEP-BAK-10), such as `postgres-restore.md`. One for each | The tool, once |
| `secret-rotation.md` | Every secret, where it is set and how to change it ([SEC-SECRET-07](../security/secrets.md)) | You |

- **DOC-RUN-02a** The ones from the tool already link to the others. Those links work once the files are there, which is a line of the
  [checklist for going live](../production/going-live.md).
- **DOC-RUN-02b** *Changed in December 2026.* Until then, this rule asked for `<app>-down.md`, `<app>-errors.md`, `<app>-slow.md`, `<app>-rollback.md`,
  `<dependency>-unreachable.md` and `backup-too-old.md`. They are sections of `production-down.md` now. An ADR that names DOC-RUN-02 for one of them means that section.
- **DOC-RUN-02c** A project MAY have more, for trouble of its own that needs many steps. `production-down.md` gets a line that leads there.

## DOC-RUN-03 Every alert has a runbook

- Every alert MUST link to the place that helps (for example with a `runbook_url` annotation): a heading in `production-down.md`, or a runbook of its own.
- That place names the alert exactly as the alerting tool shows it.
- An alert without a runbook is not finished. Alerts themselves are defined in
  [OBS-ALERT](../../choices/observability/telemetry/alerts.md).

## DOC-RUN-04 Required sections

Every runbook starts with front matter `last-reviewed: YYYY-MM-DD`, a `# <Failure>` title and a one-sentence summary.

`production-down.md` and `server-lost.md` cover many failures and keep the headings that the tool gave them. The restore runbooks, and those that you write, have
these, in this order ([template](templates/runbook.md)):

| Heading | What goes in it |
|---|---|
| `## Trigger` | The exact alert name and/or the symptom someone reports |
| `## Impact` | What users notice, and the level, SEV1 to SEV3 ([PROD-DOWN-02](../production/production-down.md)) |
| `## Diagnosis` | Numbered steps to confirm the cause |
| `## Mitigation` | Numbered steps to restore service fast, then how to confirm it worked |
| `## Escalation` | Who to contact, how, and when |

`## Notes` (past incidents, related runbooks) is optional and goes last.

## DOC-RUN-05 Written for 3 a.m.

- Steps are numbered and each says what you should see, so the reader knows whether it worked.
- Commands are copy-pasteable: real environment names, real service names, no guessing.
  Dashboards and logs are linked, not described.
- Mitigation restores service first (going back a version, a restart). Root-cause fixes come
  later, in a ticket.

## DOC-RUN-06 Kept current

- A runbook used in an incident MUST be corrected in the incident's follow-up if any step was
  wrong or missing.
- Every runbook SHOULD be reviewed at least every 6 months; reviewing it means following its
  steps against a real environment and updating `last-reviewed`.

## DOC-RUN-07 Enforced in CI

`guide check` treats a project as deployed once an app has a `Dockerfile`. Then it fails when:

- `production-down.md` is missing, or `server-lost.md` in a project with an app on a server;
- a runbook has no real title, or a required section is missing, out of order or still the template's placeholder;
- a runbook has no valid `last-reviewed` date. The ones from the tool need theirs only from version `1.0.0` on, because they are tried before going live.

A `README.md` in `docs/runbooks/` is ignored. Whether a restore runbook is there for each database, it doesn't check: that is a line of `docs/go-live.md`.
