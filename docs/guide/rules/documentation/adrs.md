# Architecture Decision Records

Part of [Documentation](index.md).

Decisions are recorded with the standard [MADR 4.0.0](https://adr.github.io/madr/) template,
copied unchanged into [templates/adr.md](templates/adr.md).

## DOC-ADR-01 Decisions are in `docs/adr/`

A project's ADRs MUST be in `docs/adr/`, one file per decision. The folder appears with the first one. A monorepo has
one `docs/adr/` at the root for all apps.

## DOC-ADR-02 When an ADR is required

An ADR MUST be written when:

- adding a framework, library or infrastructure component that would be hard to remove later
- breaking a MUST rule of this guide (see [Breaking a rule](../../README.md#breaking-a-rule))
- changing the public API, data model or architecture in a way that is hard to undo
- choosing between real alternatives that someone will later ask "why?" about

## DOC-ADR-03 MADR format

- New ADRs are copied from [templates/adr.md](templates/adr.md). Sections MADR marks as optional
  MAY be deleted.
- These parts are required (MADR leaves the first two optional; we don't):
  - front matter `status` and `date` (`YYYY-MM-DD`, the day the decision was last updated)
  - `## Context and Problem Statement`
  - `## Considered Options`, with at least two options
  - `## Decision Outcome`
- `status` is one of `proposed`, `accepted`, `rejected`, `deprecated` or
  `superseded by ADR-NNNN`.

## DOC-ADR-04 File names

- Files are named `NNNN-title-with-dashes.md`: a four-digit number, then the title in lowercase
  kebab-case. Example: `0007-use-postgresql-for-orders.md`.
- Numbers go up by one and are never reused, even for rejected ADRs.
- The title says what was decided, in the imperative: "Use PostgreSQL for orders", not
  "Database".

## DOC-ADR-05 Accepted ADRs don't change

- An ADR is written on a branch with status `proposed` and merged with status `accepted` (or
  `rejected`: rejected ADRs are kept, so nobody proposes the same thing again without knowing).
- Once accepted, its decision is never rewritten. To change it, write a new ADR and set the old
  one's status to `superseded by ADR-NNNN`. Fixing typos and broken links is fine.

## DOC-ADR-06 ADRs that break a guide rule

An ADR that breaks a rule of this guide names the rule ID in its title or in
`## Context and Problem Statement`, e.g. "Allow flat feature folders in the scripts app (breaks
STR-06)". Search for the rule ID to find every exception.

## DOC-ADR-07 Enforced in CI

`guide check` fails when a choice needs an ADR that isn't there, a file name doesn't match
`NNNN-title.md`, two ADRs share a number, `status` or `date` is missing or invalid, or a required
section is missing or still the template's placeholder. Only `README.md` and `adr-template.md`
in `docs/adr/` are ignored; any other Markdown file there must be a valid ADR.
