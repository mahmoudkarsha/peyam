# Dead code and duplication

Part of [Code Quality](index.md).

## QUAL-DEAD-01 No unused code or dependencies

Unused files, exports, functions, imports and dependencies are deleted, not kept "for later": git
keeps the history. Each language's tool runs in the `lint` script (QUAL-LINT-05):

| Language | Unused code | Unused dependencies |
|---|---|---|
| TypeScript | [knip](https://knip.dev/) (files, exports, types) | knip |
| Python | Ruff `F401`, `F841`, and [vulture](https://github.com/jendrikseipp/vulture) `--min-confidence 80` | [deptry](https://deptry.com/) |
| Java | PMD `UnusedPrivateField`, `UnusedPrivateMethod`, `UnusedLocalVariable`; `javac -Xlint` | Gradle [dependency-analysis](https://github.com/autonomousapps/dependency-analysis-gradle-plugin) plugin (`buildHealth`) |
| Dart | `dart analyze` (`unused_element`, `unused_import`, …) | [dependency_validator](https://pub.dev/packages/dependency_validator) |

A public API of a `library` that has no users inside the repo is not dead code: it is listed in
the tool's config as an entry point.

**TypeScript.** knip reads the whole repo at once, so it runs once, from the root: `pnpm add -D knip`, with `-w` in a monorepo. [`knip.json`](../../../../knip.json) says where
the code begins. `guide init` writes it, and the project adds its own beginnings, such as a script that only a `package.json` starts.

```json
"lint": "turbo run lint && knip --no-config-hints"
```

In a repo with one app, it is the last part of that app's `lint` script. `--no-config-hints` hides remarks about settings that this repo doesn't need, such as those for `packages/`.

- **QUAL-DEAD-01a** A finding is deleted, not added to `knip.json`. That file is only for what something outside the code starts or uses.
- **QUAL-DEAD-01b** shadcn's components in `shared/ui/primitives/` may export parts that nobody uses. A whole file there that nobody uses is deleted.

**Java.** In the app's `build.gradle.kts`, with the plugin `com.autonomousapps.dependency-analysis`. A starter of Spring Boot has no code, only a list of other libraries, so it always
looks unused. Without the exception, every app would fail. An unused starter is therefore found in review.

```kotlin
dependencyAnalysis {
    issues {
        all {
            onUnusedDependencies {
                severity("fail")
                excludeRegex(".*:spring-boot-starter.*")
            }
        }
    }
}
```

**Dart.** `flutter pub add dev:dependency_validator` is enough.

*Checked (2026-12-25): knip 6.58 on a small NestJS and React app from `guide init`, as a monorepo and each as a repo of its own: nothing was reported wrongly, and an unused file, export and
package were found. dependency-analysis 3.21 with Spring Boot 4.1 and Gradle 9.8, and dependency_validator 5.1 on a small Flutter app: both found only the package that was really unused.*

## QUAL-DEAD-02 No commented-out code

Commented-out code is deleted. Checked by Ruff `ERA001` (Python) and review (TypeScript, Java, Dart).

## QUAL-DUP-01 Duplication stays under 3%

[jscpd](https://github.com/kucherenko/jscpd) checks copy-pasted code in every language.
[`guide check`](../../project-file.md#enforcement) runs it once per app in `project.yml` (docs sites skipped), with that app's limit: 3% by default, or the app's
`duplication` limit ([CLS-LIM-01](../../project-file.md#limits)). It runs in
`scripts/verify.sh` and CI.

The shared settings live in `.jscpd.json` at the repo root, without `threshold` (`guide check`
passes it; CLS-LIM-03b). `guide init` writes it from [this template](../../../../.jscpd.json). It leaves out generated code and tests.

- jscpd is a dev dependency of the root `package.json`: `pnpm add -D jscpd`. A repo without JavaScript has that file only
  for this, with `"private": true` and no `"scripts"`; `verify.sh` then knows there is no JavaScript to check.
- 3% is the same limit as SonarQube's default quality gate (QUAL-SONAR-04).
- Each app is checked on its own, so code copied *between* apps is not found here. Code two apps
  share belongs in a package (STR-09), and review checks for it.
- Test code is excluded: repeating setup in tests keeps each test readable on its own (rules/testing).

## QUAL-DUP-02 Remove duplication by moving it to the right place

Duplicated code is moved where the structure says it belongs: inside the feature, to the feature's
public API (STR-08), or to `shared/` when two or more features need it (STR-09). Code that only
looks alike but changes for different reasons stays separate.
