# Releases

**Always applies.** How a version gets its number, how it goes out, and how it is taken back.

## How it works

Every merge to `main` is built and tested, but users don't get it yet. A **release** is the moment the owner
says: "this state of `main` is version 1.5.0, and users get it."

```mermaid
flowchart LR
  work["Merged branches<br/>+ lines in the changelog"] --> commit["Release commit<br/>number and changelog"]
  commit --> ci["CI builds and tests it<br/>image: git SHA"]
  ci --> staging["Checked on staging"]
  staging --> tag["Git tag v1.5.0"]
  tag --> name["The same image<br/>also gets the tag 1.5.0"]
  name --> deploy["Deployed"]
```

Three ideas are behind the rules:

- **What was tested is what goes out.** The image is built once, from the release commit. After it is tested, it
  gets the version as a second name. Building again for the release could give a different image, for example
  because a base image or a package changed in between.
- **A version never changes.** `1.5.0` means the same code today and next year. That makes a rollback safe
  ([DEP-ROLL-01](rollback.md)) and tells you what a user had when they report a problem.
- **Releasing is a decision, not a side effect.** An agent prepares it, and the owner decides when, and with
  which number.

Which things get a number is a choice: one for the whole project, or also one per app. See
[versioning](../../choices/versioning/index.md).

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [Version numbers](versions.md) | What each part of the number means, the first version, where it is written | REL-VER-* |
| 2 | [Changelog](changelog.md) | `CHANGELOG.md`: who writes it, for whom, and when | REL-LOG-* |
| 3 | [Making a release](making-a-release.md) | The steps, the git tag, urgent fixes | REL-MAKE-* |
| 4 | [Rollback](rollback.md) | Going back to the last good release | DEP-ROLL-* |

A prototype doesn't need any of this ([CLS-TIER-01](../../choices/tier/index.md)).

## Templates

| File | Copied to | Rules |
|---|---|---|
| [CHANGELOG.md](../../../../CHANGELOG.md) | `CHANGELOG.md` | REL-LOG-01 |

## Enforcement

The `project` part of [`guide check`](../../project-file.md#enforcement) compares the newest version in
`CHANGELOG.md` with the number in every app's own file, and with `releases.yml` when the project has one. It
fails when one was forgotten. Whether the number is the right one, and whether the changelog is clear, is
checked by the owner (REL-MAKE-01).
