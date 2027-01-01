# Tech Stack

The approved runtimes, frameworks and libraries for every stack, and the rules for adding and
updating dependencies.

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [Runtimes and frameworks](runtimes-and-frameworks.md) | The stacks, version pinning, PostgreSQL, upgrades | TECH-FW-* |
| 2 | [Data access](data-access.md) | The domain style picks the library (MikroORM or Drizzle for NestJS), migrations, ORM out of the domain | TECH-DATA-* |
| 3 | [Libraries](libraries.md) | One library per job: validation, config, HTTP, state, routing, forms, models | TECH-LIB-* |
| 4 | [Dependencies](dependencies.md) | Adding a library, lockfiles, updates | TECH-DEP-* |

Testing tools are in [rules/testing](../testing/tools.md), linters and formatters in
[03](../naming/index.md) and [05](../code-quality/index.md).

Rule IDs in this topic have the form `TECH-<AREA>-<NN>`.

## Enforcement

- `pnpm install --frozen-lockfile`, `uv sync --locked` and `flutter pub get --enforce-lockfile`
  fail in CI when a lockfile is out of date (TECH-DEP-02a).
- The layer boundary checks (choices/architecture) already forbid ORM imports in
  `domain/` (TECH-DATA-02).
- Library choices (TECH-LIB-01) and new dependencies (TECH-DEP-01) are checked in review.
