# Getting started

Part of [Documentation](index.md).

`docs/getting-started.md` takes a developer from a clean machine to running apps with passing
tests. The repo README's `## Install` links to it ([DOC-REPO-03](repo-readme.md)).

## DOC-START-01 One file per repo

Every repo MUST have exactly one `docs/getting-started.md`, copied from
[templates/getting-started.md](../../../getting-started.md) and filled in. In a monorepo it covers
the whole repo; apps and packages don't get their own.

| What | Where |
|---|---|
| Tools, versions, clone, `.env`, local services, database | `docs/getting-started.md` |
| Running and testing everything from the root | `docs/getting-started.md` → `## Run`, `## Test` |
| Running, testing and configuring **one** app | `apps/<app>/README.md` → `## Usage`, `## Configuration` ([DOC-APP-02](app-and-package-readmes.md)) |

App-specific commands are written once, in the app's README, and linked from here.

## DOC-START-02 Required sections

The file starts with `# Getting started` and one sentence, then has these headings in this order:

| Heading | What goes in it |
|---|---|
| `## Prerequisites` | A table of every tool: exact version, the file that pins it, where to install it |
| `## Setup` | Numbered steps from clone to ready, each with a code block and what you should see |
| `## Run` | The root command that starts everything, and where each app runs (URL or port) |
| `## Test` | Root commands for lint, unit, integration and end-to-end tests, and which ones CI runs |
| `## Troubleshooting` | Known problems as *symptom → fix*; `None yet.` for a new project |

`## IDE setup` (recommended extensions and settings) is optional and goes right before
`## Troubleshooting`. No other headings.

## DOC-START-03 Versions come from the repo

Each version in `## Prerequisites` MUST match the file the tool itself reads, and the table names
that file, so there is one source of truth:

| Tool | Pinned in |
|---|---|
| Node.js | `.nvmrc` |
| pnpm | `packageManager` in the root `package.json` |
| Python | `.python-version` (read by uv) |
| Java | Gradle toolchain in `build.gradle.kts` |
| Flutter | `environment.flutter` in `pubspec.yaml` |
| Docker | No pin: minimum version stated in the table |

## DOC-START-04 Setup ends ready to run

`## Setup` covers, in this order: clone, install dependencies, create `.env` from `.env.example`,
start local services (`./scripts/dev-up.sh`, DEP-LOCAL-01), create and seed the database. After the last step,
every command in `## Run` and `## Test` works.

## DOC-START-05 Run and Test link every app

In a monorepo, `## Run` MUST link to the README of every app in `apps/` (for its own commands), so
a new app can't be forgotten. `## Test` gives the root commands; per-app test commands live in
each app's README.

## DOC-START-06 Copy-pasteable, in bash

- Every command works when pasted as is: real paths, real names, no `<placeholders>` to fill in.
- Commands are written for bash. On Windows, developers use Git Bash or WSL.

## DOC-START-07 Kept current

- A change to the setup (a new tool, version, environment variable, local service or seed step)
  MUST update this file on the same branch.
- Every new team member follows it on a clean machine and fixes whatever was wrong or missing,
  on their first branch.
- A problem someone hits that isn't in `## Troubleshooting` gets added there once it's solved.

## DOC-START-08 Enforced in CI

`guide check` ([Enforcement](index.md#enforcement)) fails when the file is missing, a
required section is missing, out of order or still the template's placeholder, `## Setup`,
`## Run` or `## Test` has no code block, or (in a monorepo) `## Run` doesn't link to every app's
README.
