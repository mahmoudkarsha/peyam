# Tools

Part of [Testing](index.md).

## TEST-TOOL-01 One set of tools per stack

| Stack | Runner and assertions | Real dependencies (TEST-LVL-03) | Fake HTTP server (TEST-LVL-04c) | Checking calls (TEST-LVL-04b) | E2E |
|---|---|---|---|---|---|
| React | Vitest + Testing Library (`@testing-library/react`, `user-event`, `jest-dom`), `axe-core` | — | MSW | `vi.fn()` | Playwright, `@axe-core/playwright` |
| NestJS | Vitest + Supertest | Testcontainers (`@testcontainers/postgresql`, …) | MSW | `vi.fn()` | — |
| FastAPI | pytest + pytest-cov, httpx `AsyncClient` | testcontainers-python | respx | `unittest.mock` | — |
| Spring Boot | JUnit 5 + AssertJ + MockMvc (`spring-boot-starter-test`) | Testcontainers with `@ServiceConnection` | WireMock | Mockito | — |
| Flutter | `flutter_test` | — | `http_mock_adapter` (for dio) | mocktail | `integration_test` |

- **TEST-TOOL-01a** These are the only test libraries. Another one needs an ADR.
- **TEST-TOOL-01b** NestJS uses Vitest instead of its default Jest, so both TypeScript stacks share
  one runner and one config style (TEST-TOOL-03).
- **TEST-TOOL-01c** Versions are pinned like every other dependency (rules/tech-stack).
- **TEST-TOOL-01d** Contract tests use Schemathesis ([API-CHK-04](../api/checks.md)).

## TEST-TOOL-02 Real dependencies

- **TEST-TOOL-02a** Containers use the same image and version as production (`postgres:17`, not
  `postgres:latest`), so a version upgrade is tested before it ships.
- **TEST-TOOL-02b** One container per dependency per test run, started once and shared by all
  integration tests. Tests stay apart through TEST-LVL-03c, not through new containers.
- **TEST-TOOL-02c** Docker is the only requirement to run the integration tests, locally and in
  CI, and uv for the contract tests ([API-CHK-04b](../api/checks.md)). No database is installed on the machine for tests.

## TEST-TOOL-03 React and NestJS: Vitest

React (`vite.config.ts`):

```ts
test: {
  environment: "jsdom",
  setupFiles: ["./test/setup.ts"],
}
```

```ts
// test/setup.ts: runs before each test file, and before the app's modules are imported
import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";
import { server } from "./support/msw-server";

// What /config.js does in the browser (DEP-GW-05).
Object.assign(window, { __CONFIG__: { apiUrl: "http://api.test", environment: "test" } });
window.scrollTo = () => {}; // jsdom doesn't scroll
configure({ asyncUtilTimeout: 4_000 });

server.listen({ onUnhandledFrame: "error" });
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});
```

- **TEST-TOOL-03e** `server.listen()` isn't in `beforeAll`: that runs after the imports of the test file. A library that keeps the browser's `fetch` when it
  is imported, as Better Auth's client does, would then go around MSW, to the real network, and `onUnhandledFrame` wouldn't notice.
- **TEST-TOOL-03f** `asyncUtilTimeout` is how long `findBy…` and `waitFor` wait. A page that loads when it's opened (REACT-PAGE-03) is compiled at that
  moment, so in the first test of a file it often takes longer than the usual second. 4 seconds stay below Vitest's limit of 5 for a test, so a failure still
  says what wasn't found.

`onUnhandledFrame: "error"` makes a test fail when the app calls an API no handler covers, so
no test reaches a real server by accident. Before MSW 3 it was called `onUnhandledRequest`; version 3 ignores that name without an error.

NestJS (`vitest.config.ts`): Vitest's default compiler doesn't emit the decorator metadata Nest's
dependency injection needs, so it compiles with SWC, as the NestJS docs describe:

```ts
import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { root: "./", setupFiles: ["reflect-metadata"] },
  plugins: [swc.vite({ module: { type: "es6" } })],
});
```

`reflect-metadata` is loaded first, because a unit test of a class with decorators, such as a request DTO, doesn't import Nest, which would bring it.

**NestJS: the tests use the real app.** `main.ts` adds things around the modules: the login, CORS, the size of a body, headers. A test that only builds `AppModule` doesn't have them. It then passes, while
the real app refuses the request, or the other way round. So both use the same function:

```ts
// src/configure-app.ts
/** What NestFactory.create and the tests both need. Better Auth reads the body of its requests itself (AUTHN-IN-02c). */
export const APP_OPTIONS = { bodyParser: false, bufferLogs: true } as const;

/** Everything around the modules, in the order in which a request meets it. */
export function configureApp(app: NestExpressApplication): void {
  app.useLogger(app.get(Logger));
  app.set("trust proxy", ["loopback", "linklocal", "uniquelocal"]); // DEP-GW-07d
  app.enableCors({ … });
  app.use("/api/auth", toNodeHandler(auth)); // before the body parser
  app.useBodyParser("json", { limit: "1mb" });
}
```

```ts
// src/main.ts
const app = await NestFactory.create<NestExpressApplication>(AppModule, APP_OPTIONS);
configureApp(app);
protectApp(app); // PROD-STOP
await app.listen(3000, "0.0.0.0");
```

```ts
// test/support/app.ts
/** The app as it runs in production. Only what leaves our system is replaced. */
export async function startApp() {
  const emails = new FakeEmailSender();
  const module = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(EmailSender).useValue(emails).compile();
  const app = module.createNestApplication<NestExpressApplication>(APP_OPTIONS);
  configureApp(app);
  await app.init();
  return { app, emails, api: () => request(app.getHttpServer()), person: (role: string) => logIn(app, role) };
}

/** What startApp gives. */
export type TestApp = Awaited<ReturnType<typeof startApp>>;
```

- **TEST-TOOL-03a** `src/configure-app.ts` has everything that `main.ts` would add around the modules. In `main.ts` stays only what belongs to the process: `protectApp` with its signals, and `listen`.
- **TEST-TOOL-03b** `test/support/app.ts` is the only place that builds the app for tests. It replaces what leaves our system, such as emails ([DES-MAIL-08](../design/email.md)), and nothing else.
- **TEST-TOOL-03c** A test gets a user who is logged in from there. `logIn` makes one with `auth.api.createUser({ body: { …, role, data: { emailVerified: true } } })`, logs in over HTTP and keeps the cookie. So the login
  itself is the real one. It returns `session`, the value of that cookie, and `get` and `post`, which send it.
- **TEST-TOOL-03d** The settings for tests are in one file of Vitest's `setupFiles`, before the app is imported. The address of the database comes from `globalSetup`, which starts the container.

## TEST-TOOL-04 FastAPI: pytest

```python
# tests/integration/conftest.py
import pytest
from httpx import ASGITransport, AsyncClient
from testcontainers.postgres import PostgresContainer


@pytest.fixture(scope="session")
def database_url():
    with PostgresContainer("postgres:17", driver="psycopg") as postgres:
        url = postgres.get_connection_url()
        run_migrations(url)  # Alembic upgrade head (TEST-LVL-03b)
        yield url


@pytest.fixture
async def client(database_url):
    app = create_app(database_url=database_url)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
```

- Async tests run with the `anyio` pytest plugin (`@pytest.mark.anyio`), as in FastAPI's docs.
- Outgoing HTTP calls from adapters are faked with respx: `respx.post("https://api.stripe.com/…")`.

## TEST-TOOL-05 Spring Boot: JUnit 5

```java
// src/test/java/com/org/app/support/TestcontainersConfiguration.java
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

  @Bean
  @ServiceConnection
  PostgreSQLContainer postgres() {
    return new PostgreSQLContainer("postgres:17");
  }
}
```

```java
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class CancelOrderIT {
  // …
}
```

- `@ServiceConnection` points the app's datasource at the container: no URLs in test properties.
- Flyway runs the migrations when a test starts the app (TEST-LVL-03b). On a server only `migrate` does that, so `application.yml` turns it off
  (DEP-MIG-01). `src/test/resources/config/application.yml` turns it on again. The folder `config/` matters: a second `application.yml` directly in
  `resources/` would hide the app's own.

  ```yaml
  spring:
    flyway:
      enabled: true
  ```

- `PostgreSQLContainer` is `org.testcontainers.postgresql.PostgreSQLContainer` (Testcontainers 2).
- Spring keeps the context, and so the container, between test classes with the same
  configuration (TEST-TOOL-02b). Test classes don't add their own `@MockitoBean`s for things that
  aren't needed, because each different set starts a new context.
- External APIs are faked with WireMock; unit tests use AssertJ (`assertThat`) for every assertion.

## TEST-TOOL-06 Flutter

- Unit and widget tests use `flutter_test`. Fakes are hand-written (`testing/fakes/`); mocktail
  only checks that a call happened (TEST-LVL-04b).
- Integration tests (`test/integration/`) run a feature with its real repository and data source,
  and fake the HTTP layer with `http_mock_adapter`'s `DioAdapter`.
- E2E journeys use `integration_test` on a device or emulator.

## TEST-TOOL-07 E2E: Playwright

`e2e/` is its own package, which `guide` makes: [E2E tests](e2e.md). Tests find elements by role and label
(`getByRole("button", { name: "Cancel order" })`), not by CSS classes.

## TEST-TOOL-08 What was checked

The class and package names here were checked against the current releases (Testcontainers 2.0.5 for Java, Spring Boot 4.2). The snippets follow each tool's
documentation. Those of NestJS ran in a small shop (2026-12-25, 33 integration tests), and so did React's `setup.ts` (39 tests in six files, with pages that
load when they are opened, and a login). The others were not run as a full project here.
