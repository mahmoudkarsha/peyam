# Running Tests

Part of [Testing](index.md).

## TEST-RUN-01 Each level runs on its own

Every app has one command per level, so a developer or an agent can run the fast tests alone:

| Stack | Unit | Integration and contract |
|---|---|---|
| TypeScript | `pnpm test:unit` → the runner on `src/` | `pnpm test:int` → the runner on `test/integration/` |
| Python | `uv run pytest tests/unit` | `uv run pytest tests/integration` |
| Java | `./gradlew test` (runs `*Test`) | `./gradlew integrationTest` (runs `*IT`) |
| Dart (Flutter) | `flutter test --exclude-tags integration` | `flutter test --tags integration` |
| E2E | `scripts/e2e.sh` ([template](../../../../scripts/e2e.sh)): starts the local stack, runs `pnpm --dir e2e test` (Playwright), stops it. Flutter: `flutter test integration_test` | |

**Java:** Gradle's `test` task runs everything by default, so `build.gradle.kts` splits it:

```kotlin
tasks.test {
    useJUnitPlatform()
    exclude("**/*IT.class")
}

val integrationTest by tasks.registering(Test::class) {
    description = "Runs the integration and contract tests (*IT)."
    group = "verification"
    useJUnitPlatform()
    testClassesDirs = sourceSets.test.get().output.classesDirs
    classpath = sourceSets.test.get().runtimeClasspath
    include("**/*IT.class")
    shouldRunAfter(tasks.test)
}

tasks.check { dependsOn(integrationTest) }
```

**Dart:** a test file in `test/integration/` starts with `@Tags(['integration'])` followed by
`library;`, and `dart_test.yaml` declares the tag:

```yaml
tags:
  integration:
```

## TEST-RUN-02 Where each level runs

| Level | Locally (`scripts/verify.sh`) | CI, every branch | CI, `main` |
|---|---|---|---|
| Unit | ✅ | ✅ | ✅ |
| Integration and contract | ✅ (needs Docker for Testcontainers) | ✅ | ✅ |
| Coverage gate (TEST-COV-04) | ✅ | ✅ | ✅ |
| E2E | On demand | | ✅ against the local stack with the new images, before they are pushed |

A red E2E run on `main` is a red `main`: it is fixed before anything else (DEP-CI-03).

## TEST-RUN-03 Test files are checked with the rest

The `tests` part of [`guide check`](../../project-file.md#enforcement) runs in `scripts/verify.sh`
and in CI. It fails when:

- a test file is longer than its app's `test-file-lines` limit (400 by default) in non-blank lines (TEST-SIZE-02);
- a TypeScript test ends in `.spec.ts`, or an integration test is outside `test/integration/` or
  misnamed (TEST-STR-02, TEST-NAME-01);
- a Python test is outside `tests/unit/` and `tests/integration/`, or not named `test_*.py`;
- a Dart test in `test/integration/` is missing `@Tags(['integration'])` (TEST-RUN-01).
