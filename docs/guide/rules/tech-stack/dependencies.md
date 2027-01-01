# Dependencies

Part of [Tech Stack](index.md).

## TECH-DEP-01 Adding a dependency

A library that is not in this topic's tables needs an ADR, and it MUST:

- be maintained: a release in the last 12 months and issues being answered;
- have an allowed license: MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, ISC, MPL-2.0 (checked
  automatically, [SEC-DEP-04](../security/dependency-scanning.md));
- be worth its weight: it does something the standard library or the existing stack can't do in a
  few lines (TECH-LIB-02c).

## TECH-DEP-02 Versions are locked

| Stack | Declared in | Locked in |
|---|---|---|
| TypeScript | `package.json` | `pnpm-lock.yaml` |
| Python | `pyproject.toml` | `uv.lock` |
| Java | `gradle/libs.versions.toml` (Gradle version catalog) | `gradle.lockfile` (Gradle dependency locking on), Spring Boot's BOM |
| Dart | `pubspec.yaml` | `pubspec.lock` |

- **TECH-DEP-02a** Lockfiles are committed, and installs in CI use them unchanged
  (`pnpm install --frozen-lockfile`, `uv sync --locked`, `flutter pub get --enforce-lockfile`).
- **TECH-DEP-02b** Java versions live only in the version catalog; build files refer to
  `libs.…`, never to a version string.
- **TECH-DEP-02c** Gradle locks nothing by itself. `dependencyLocking { lockAllConfigurations() }` in `build.gradle.kts` turns it on, and
  `./gradlew dependencies --write-locks` writes `gradle.lockfile`. Run that again after every change of a version. The image is built with the versions in that file.

## TECH-DEP-03 Updates come as branches

An update is a change like any other: a branch, the tests, a review (QUAL-REV-01 … 04). The tests decide, not the version number.

- **TECH-DEP-03a** Security updates come first, within the times in [SEC-DEP-06](../security/dependency-scanning.md). The scan of every build finds them.
- **TECH-DEP-03b** Nothing else opens these branches by itself: whoever works on the project looks once a month what is new, or asks an agent to. `pnpm outdated -r`, `uv tree --outdated --depth 1` and
  `flutter pub outdated` list it. Gradle has no such command: look at the releases of Spring Boot, which sets most of the versions.
- **TECH-DEP-03c** Small updates (`4.1` → `4.2`) go together in one branch. A new first number (`4` → `5`) gets a branch of its own, and its release notes are read first.
- **TECH-DEP-03d** A project on GitHub MAY use Dependabot for this. It writes `.github/dependabot.yml` itself.
