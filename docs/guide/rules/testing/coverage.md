# Coverage

Part of [Testing](index.md).

## TEST-COV-01 The gates

Coverage is measured over unit and integration tests together. Each app with tier `production`
MUST reach:

| Gate | Default | `project.yml` key |
|---|---|---|
| Lines | ≥ 80% | `coverage-lines` |
| Branches | ≥ 70% | `coverage-branches` |
| Lines in `domain/` (the business rules) | ≥ 90% | `coverage-domain-lines` |

Each app can set its own gates under its path in `project.yml`
([CLS-LIM](../../project-file.md#limits)): raising one is free, lowering one needs an ADR. A `prototype` has no gate (CLS-TIER-01).

80% is between what Google calls commendable (75%) and exemplary (90%). Coverage shows what is
*not* tested; reaching the gate doesn't prove the tests are good. That is what TEST-LVL-02 and
review are for.

## TEST-COV-02 What is not counted

Code with nothing to test is excluded in each tool's coverage config:

- generated code (`generated/`, `*.g.dart`, `*.freezed.dart`);
- wiring: entry points (`main.ts`, `main.py`, `main.dart`, `Application.java`), Nest modules,
  `wiring.py`, Spring `@Configuration` classes, `config/` folders;
- migrations;
- templates of the guide that were copied and not changed, such as `src/shared/running/`, `safe-error.ts` and the units of work: they are tested in the guide. One that the project changes counts again.

Nothing else is excluded to reach a gate. Code that is hard to test is a design problem
(DES-PRIN-13), not a reason to exclude it.

## TEST-COV-03 Every app writes one report

The test run writes a coverage report to a fixed place, so `guide check` can read
it:

| Stack | Command (unit and integration together) | Report |
|---|---|---|
| TypeScript (Vitest) | `vitest run --coverage` | `<app>/coverage/lcov.info` |
| Python (pytest-cov) | `uv run pytest --cov --cov-branch --cov-report=lcov:coverage/lcov.info` | `<app>/coverage/lcov.info` |
| Java (JaCoCo) | `./gradlew test integrationTest jacocoTestReport` | `<app>/build/reports/jacoco/test/jacocoTestReport.xml` |
| Dart (Flutter) | `flutter test --coverage` | `<app>/coverage/lcov.info` |

TypeScript (`vite.config.ts` or `vitest.config.ts`):

```ts
// Copied from the guide and not changed (TEST-COV-02).
const fromTheGuide = ["src/shared/running/**", "src/shared/logging/safe-error.ts", "src/shared/database/*unit-of-work.ts"];

test: {
  coverage: {
    provider: "v8",
    reporter: ["text", "lcovonly"],
    include: ["src/**/*.{ts,tsx}"],
    exclude: ["src/**/generated/**", "src/main.ts", "src/main.tsx", "src/**/*.module.ts", "src/app/**", ...fromTheGuide],
  },
},
```

Python (`pyproject.toml`):

```toml
[tool.coverage.run]
source = ["src"]
omit = ["*/migrations/*", "*/main.py", "*/wiring.py", "*/generated/*"]
```

Java (`build.gradle.kts`): the report covers both test tasks (TEST-RUN-01):

```kotlin
plugins { jacoco }

tasks.jacocoTestReport {
    dependsOn(tasks.test, integrationTest)
    executionData(tasks.test.get(), integrationTest.get())
    reports { xml.required = true }
    classDirectories.setFrom(files(classDirectories.files.map {
        fileTree(it) { exclude("**/Application.class", "**/*Configuration.class", "**/config/**", "**/generated/**") }
    }))
}
```

Dart: `flutter test --coverage` has no exclude option; `guide check` skips `*.g.dart`,
`*.freezed.dart` and `generated/` files itself.

## TEST-COV-04 Enforcement

The `coverage` part of [`guide check`](../../project-file.md#enforcement) runs after the tests in
`scripts/verify.sh` and in CI. For every app in `project.yml` except docs sites, it reads
the report, compares lines, branches and `domain/` lines with that app's gates, and fails when one is
below or a report is missing. A file is counted as domain code when its path has a `domain`
folder (Java: a `domain` package).

Dart reports have no branch data, so Flutter apps are checked on lines and domain lines only.
