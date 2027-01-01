# App and package READMEs

Part of [Documentation](index.md).

In a monorepo, every app and package has its own README following the
[Standard Readme](https://github.com/RichardLitt/standard-readme) specification, like the repo
README ([repo README](repo-readme.md)). In a single-app repo the repo README is the only one.

## DOC-APP-01 Every app and package has a Standard Readme

Every folder in `apps/` and `packages/` MUST have a `README.md` copied from
[templates/app-README.md](templates/app-README.md) and filled in, following the Standard Readme
spec.

## DOC-APP-02 Sections, in the spec's order

| Section | Status | What goes in it |
|---|---|---|
| `# <title>` | Required | The folder name (`# api`), or a readable name followed by the folder name: `# Shop API _(api)_` |
| Short description | Required | One line under the title, under 120 characters, no heading |
| `## Table of Contents` | Required for READMEs of 100+ lines | Links to every `##` section |
| `## Install` | Required | Code block: how to install this folder's dependencies |
| `## Usage` | Required | Code block. Apps: how to run, test and build. Packages: the import and a typical call |
| `## Configuration` | Required for apps that read environment variables | Every variable: required or not, default, description |
| `## API` | Optional, packages | Link to the generated API docs, or describe the exports |
| `## Contributing` | Required | Where to ask questions, whether PRs are accepted. Internal code links to the root README |
| `## License` | Required, always last | SPDX identifier and owner, or `UNLICENSED` |

Other optional Standard Readme sections (`## Background`, `## Security`, `## Maintainers`,
`## Thanks`) MAY be used in the positions the spec gives them. `## Configuration` is our name
for a Standard Readme "extra section".

## DOC-APP-03 The short description matches the package

The short description MUST be identical to the `description` field of the folder's
`package.json`, `pyproject.toml` or `pubspec.yaml`, or `description` in `build.gradle.kts` for
Java, so the README, the package registry and the IDE all say the same thing. (The CI script checks
the first three; Java is checked in review.)

## DOC-APP-04 Configuration lists what the app reads

`## Configuration` lists exactly the environment variables that this app reads, no more and no less. Each one that somebody has to fill in is also in the
`.env.example` at the root of the repo (STR-04): there is one for all apps. `guide check` compares it with the other places of a setting ([DEP-SRV-05c](../infrastructure/servers.md)).

## DOC-APP-05 Commands work

Every command in `## Install` and `## Usage` MUST work when copied and run from the place the
README says (usually the repo root).

## DOC-APP-06 Enforced in CI

`guide check` checks every folder in `apps/` and `packages/`: the README exists, the
title matches the folder, the short description is present, under 120 characters and matches
`package.json` / `pyproject.toml` / `pubspec.yaml`, the required sections are present, in order,
filled in and with code blocks, `## License` is last, and READMEs of 100+ lines have a table of
contents.
