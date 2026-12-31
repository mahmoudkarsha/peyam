# Stopping an app cleanly

Part of [Running in production](index.md).

## How it works

Every deploy stops an app that is in use. Docker asks it to stop with a signal, `SIGTERM`, and ends it by force (`SIGKILL`) when it is still there after a
while. An app that ignores the signal, or simply ends at once, drops what it was doing: an upload that is half done, or a payment whose answer never
arrives. The user then tries again, and pays twice.

```mermaid
sequenceDiagram
  participant D as Docker
  participant A as Old app
  participant C as Caddy
  participant N as New app
  D->>A: SIGTERM: please stop
  A->>A: not ready, takes nothing new
  A->>C: answers the open requests (up to 20 s)
  A->>D: closes the database, exits
  Note over C: holds new requests (up to 30 s)
  D->>N: starts
  N->>C: ready, gets the waiting requests
```

A clean stop saves the **open** requests. The **new** ones come while no app is there, because the old container is gone before the new one is ready. Caddy
holds those, so a user sees a slow page and not an error.

## PROD-STOP-01 What an app does when it is asked to stop

In this order:

1. `/health/ready` answers `503`.
2. It accepts no new connections, and takes no new jobs or messages (ASYNC-RUN-01c).
3. It finishes what is open, for up to **20 seconds** (`STOP_TIMEOUT_SECONDS`).
4. It closes its connections to databases and other services, and sends its last logs and traces.
5. It exits with code `0`.

- **PROD-STOP-01a** What isn't finished after 20 seconds is ended with `500` and `INTERNAL_ERROR`, because nobody knows how much of its work was done. The exit code is still `0`. It is logged at `WARN` with `event.name: app.stop_incomplete` and how many requests were
  still open.
- **PROD-STOP-01b** The process of the app gets the signal itself. A Dockerfile's `CMD` is a list (`["node", …]`), never a line of shell, and a start script ends with
  `exec`.
- **PROD-STOP-01c** A job that takes longer than 20 seconds is given back and starts again after the deploy. So every job can run twice without harm
  ([ASYNC](../../choices/async/index.md)).
- **PROD-STOP-01d** A connection that stays open for hours, such as a stream of events to a browser, counts as an open request. An app with streams ends them itself as soon as it is asked to
  stop, and the browser connects again. Otherwise every deploy waits the full 20 seconds. It also raises `overload-open-requests`, because each stream counts there too. With NestJS, the injected
  `StopSignal` says when, and [send-events.ts](../api/streaming.md) listens to it.

## PROD-STOP-02 Docker waits long enough

Every backend has `stop_grace_period: 30s` in the Compose files. Docker's own 10 seconds are shorter than the app's 20, and it would be killed in the middle.

## PROD-STOP-03 Caddy bridges the gap

- **PROD-STOP-03a** For every backend and website, Caddy tries again for up to 30 seconds when nobody accepts the connection (`lb_try_duration 30s`). A request that reached an app is
  never sent twice, not even a `GET`: one that crashes the app would crash it again and again. Caddy repeats a `GET` unless `lb_retry_match` says otherwise.
- **PROD-STOP-03b** Two copies of each app, changed one after the other, remove the gap completely. They need about twice the memory, and migrations that fit both versions at once
  (DEP-MIG-03). A project does this only when a client needs it, with an ADR.
- **PROD-STOP-03c** An app that stops closes its port first. From then on, Caddy waits for the new one instead of sending it more work.

What a user notices while a new version starts, measured with a small app that needs 3 seconds to start:

| Server | No answer | Longest wait |
|---|---|---|
| Compose: only what changed is replaced | Never | 9 seconds |
| Coolify: **Redeploy** replaces every container, also Caddy and the database | About 3 seconds, while Caddy starts | 10 seconds |

*Checked with Caddy 2.11.9 and Docker Compose on a developer's computer, with the command that Coolify 4.7.13 uses, not on a real Coolify (December 2026).*

## Setup: NestJS

Copy [templates/nestjs/running/](templates/nestjs/running/running.module.ts) to `src/shared/running/`. The same folder does what [Overload](overload.md) and
[Heavy tasks](heavy-tasks.md) ask for. It works with Express and Fastify, and needs `@opentelemetry/api` 1.10 or newer, also without telemetry: then it does nothing. In `results/`, delete the
file of the database that the app doesn't have.

```ts
// src/config/running.config.ts
export const runningSettings = readRunningSettings(process.env);

// src/app.module.ts
imports: [RunningModule.forRoot(runningSettings), …]

// src/main.ts
const app = await NestFactory.create(AppModule, { bufferLogs: true });
app.useLogger(app.get(Logger));
protectApp(app); // instead of app.enableShutdownHooks()
await app.listen(3000, "0.0.0.0");
```

- **Never both.** With `enableShutdownHooks()` too, NestJS closes the database while requests are still open, and ends with another exit code.
- In your own code: what has a connection closes it in `onApplicationShutdown()`. The modules of MikroORM and Mongoose do so already. For a `Pool` of `pg`, write it.
- After the 20 seconds, closing gets 4 more and the last telemetry 3. Together that is below Docker's 30. Whoever raises `STOP_TIMEOUT_SECONDS` also raises `stop_grace_period`.
- A request that is ended gets `500` with `INTERNAL_ERROR`, because nobody knows how much of its work was done.

*Checked: NestJS 12.7 with Express and Fastify, bundled, in `node:24-alpine` with `docker stop -t 30` (2026-12-25). A request of 5 seconds got its answer, and the exit code was 0. One of 60 seconds
was ended after 20, with the log line and exit code 0. A new connection was refused at once. A request over an old connection was answered with `Connection: close`, and `/health/ready` with 503. The last
traces and metrics arrived. Not tried: Caddy in front of it, WebSockets, and gRPC calls that are open during the stop.*

## Setup: FastAPI

Copy [templates/fastapi/running/](templates/fastapi/running/running.py) to `src/<package>/shared/running/`. The same folder does what [Overload](overload.md) and [Heavy tasks](heavy-tasks.md) ask
for. It needs the package `opentelemetry-api`, also without telemetry: then it does nothing. Delete the files that the app doesn't need: `sqlalchemy_results.py`, `mongo_results.py` and
`procrastinate_worker.py`.

```python
# src/myapp/main.py
app = FastAPI(lifespan=lifespan)
app.include_router(health_router)
add_running(app)  # after every other middleware
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origins, …, expose_headers=["Retry-After"])  # only this one after it
```

The Dockerfile starts the app with `python -m myapp.shared.running.serve myapp.main:app …`. That is uvicorn, with the same options. **Copy the folder before you take the new Dockerfile**, or the app
doesn't start.

- uvicorn does most of it: it closes the port, waits for the open requests, and only then runs the end of the `lifespan`. The guide's part keeps old connections of Caddy open for one more
  second, because uvicorn alone drops requests that are just arriving on them. It also writes the log lines, and ends with exit code 0.
- In your own code: what has a connection closes it after the `yield` of the `lifespan`, such as `await engine.dispose()`.
- A route with `def` runs in a thread, and Python can't end a thread. Its user gets the `500`, and 5 seconds later the app ends anyway. Whoever raises `STOP_TIMEOUT_SECONDS` also raises
  `stop_grace_period`.

*Checked: FastAPI 0.168 with uvicorn 0.58 in `python:3.14-slim` with 512 MB and `docker stop -t 30` (2026-12-25). A request of 5 seconds got its answer, and the exit code was 0. One of 60 seconds was ended after 20, with
the log line, `500` and exit code 0. A route with `def` that was still busy didn't hold up the end. Of 60 clients that sent one request after the other over old connections, none lost a request. Not tried: Caddy in front of it, and
WebSockets, which aren't counted.*

## Setup: Spring Boot

Copy [templates/spring-boot/running/](templates/spring-boot/running/RunningConfiguration.java) to `shared/running/` in the app's package, and replace `com.org.app` in the first lines. Merge its `application.yml` into
yours. The same folder does what [Overload](overload.md) and [Heavy tasks](heavy-tasks.md) ask for. It needs `io.opentelemetry:opentelemetry-api`, also without telemetry: then it does nothing.
Delete `LargeResults.java` in an app without a SQL database, and the two `DbScheduler…` files in one without db-scheduler. Nothing has to be called: Spring finds the classes.

- Spring does most of it (`server.shutdown: graceful`): it waits for the open requests, and then closes the connections. The guide's part closes the port at once, answers what is still
  arriving on old connections, writes the log line, and changes Java's exit code 143 to 0.
- In your own code: what has a connection is a bean with `close()` or `@PreDestroy`. A `DataSource` is one already.
- After the 20 seconds, the threads of open requests and jobs are interrupted. Code that catches `InterruptedException` and goes on is ended 5 seconds later. A request that has given its thread back
  (`Callable`, `CompletableFuture`) gets no answer instead of the `500`: its connection is closed.

*Checked: Spring Boot 4.1.1 with Tomcat, built with Java 21 and run with Java 25 in `eclipse-temurin:25-jre` with 512 MB and `docker stop -t 30` (2026-12-25). Requests of 5 seconds got their answer, and the exit code was 0. One
of 60 seconds was ended after 20, with the log line, `500` and exit code 0. Of 60 clients that sent one request after the other over old connections, none lost a request. Not tried: Spring Boot 4.2, Jetty, WebFlux, Caddy in front of it, and the
OpenTelemetry agent.*
