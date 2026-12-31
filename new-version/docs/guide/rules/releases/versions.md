# Version numbers

Part of [Releases](index.md).

## How it works

A version has three numbers, `MAJOR.MINOR.PATCH`, and each one tells people what to expect before they read
anything else:

```
1 . 4 . 2
│   │   └─ patch: something was repaired, nothing else changed
│   └───── minor: something new, and everything that worked still works
└───────── major: something people relied on works differently, or is gone
```

This is [Semantic Versioning](https://semver.org/), which package managers use too.

## REL-VER-01 What changes which number

| What is in the release | Number | From 1.4.2 to |
|---|---|---|
| Only fixes, and work nobody notices (refactoring, dependencies) | Patch | `1.4.3` |
| At least one new feature or improvement | Minor | `1.5.0` |
| Something people rely on is gone or works differently | Major | `2.0.0` |

- **REL-VER-01a** The biggest change in the release decides. When a number goes up, the numbers after it start
  at 0 again.
- **REL-VER-01b** For an app, "people rely on it" means its users and everyone who calls its API: `/v1` is
  switched off, a feature is removed, or users have to do something again (log in, reinstall, move data). A
  new design is not a major version.
- **REL-VER-01c** For a library, it means every public name, parameter and result. If code that uses the
  library has to change, the version is major.
- **REL-VER-01d** `/v1` in the API's address is a different number ([API-VER-01](../api/versioning.md)). It
  changes only when clients must change their code.

## REL-VER-02 From 0.1.0 to 1.0.0

- **REL-VER-02a** The first version is `0.1.0`. While the first number is 0, everything may still change: a
  breaking change raises the minor number (`0.4.0` → `0.5.0`).
- **REL-VER-02b** The project becomes `1.0.0` when real users start using it. It isn't a promise that it is
  finished, only that changes are made with care from now on.

## REL-VER-03 The agent suggests, the owner decides

The agent reads the [commits](../git/commit-messages.md) since the last release, and suggests a number with the change that
decides it. A `!` means major, `feat` minor, and everything else patch. Before `1.0.0`, a `!` means minor (REL-VER-02a). The
types are a first answer, not the last one: when a commit has the wrong type, what really changed decides.

> I suggest **1.5.0**: customers can now cancel an order (#42). The other 6 changes are fixes.

The owner confirms it, or picks another one. The agent never releases on its own.

## REL-VER-04 A version is never used twice

- **REL-VER-04a** A released version is never changed, moved or used again: not the git tag, not the image, not
  the package. A mistake in `1.5.0` is repaired in `1.5.1`.
- **REL-VER-04b** There are no `1.5.0-beta` versions. Staging already runs the newest `main`, so that is where
  people try something before its release.

## REL-VER-05 Every app knows its version

The number is written in the file that the app's own tools read:

| Stack | File | Line |
|---|---|---|
| NestJS, React, the docs site | `package.json` | `"version": "1.5.0"` |
| FastAPI | `pyproject.toml` | `version = "1.5.0"` |
| Spring Boot | `build.gradle.kts` | `version = "1.5.0"` |
| Flutter | `pubspec.yaml` | `version: 1.5.0+1005000` |

- **REL-VER-05a** These files change only in the release commit (REL-MAKE-02), all together. Between two
  releases they hold the last released version.
- **REL-VER-05b** Phones compare a second, whole number to see which version is newer: the part after `+` in
  `pubspec.yaml`. It is calculated from the version, so it always goes up and nobody has to remember it:

  ```
  major × 1,000,000 + minor × 1,000 + patch          1.4.2 → 1004002
  ```

  Minor and patch stay below 1,000. Google Play's limit is 2,100,000,000, which is version `2100.0.0`.
