# Overload

Part of [Running in production](index.md).

## How it works

Every app has a limit. Near it, each new request makes all others slower. Users press "reload", which adds more requests, and in the end the memory is full and Linux
ends the app. Then **nobody** gets an answer.

The way out is to refuse some requests early, quickly and politely, so that the others still work. This is called *load shedding*. A refused request costs almost nothing. The app
stays alive, finishes what it has, and accepts everything again a moment later.

```mermaid
stateDiagram-v2
  [*] --> Normal
  Normal --> Refusing: memory above 85%,<br/>too slow, or too many open requests
  Refusing --> Normal: all below their lower limit<br/>for 5 seconds
  Refusing --> Stopping: 5 minutes, and<br/>the load is gone
  Stopping --> [*]: Docker starts it again
```

The two limits are apart on purpose. With only one, an app at 85% would refuse, drop to 84%, accept, and be at 85% again, many times a second.

Memory that stays full although the load is gone is a *leak*: a mistake in the code. Refusing doesn't help there, and a clean restart does, until the
mistake is found.

## PROD-LOAD-01 Every app has a memory limit

- **PROD-LOAD-01a** Every backend has a `mem_limit` in the Compose files, 512 MB if `project.yml` says nothing (`limits: <app>: memory`, in MB). So an app can only fill its own
  memory, and never takes the database down with it.
- **PROD-LOAD-01b** The limit is chosen by looking at it under load, not guessed: about twice what the app takes on a busy day.

## PROD-LOAD-02 When it refuses

The app looks at itself once a second:

| It watches | Refuses above | Accepts again below | Setting |
|---|---|---|---|
| Memory it has used, of what it may use | 85% | 75% | `OVERLOAD_MEMORY_PERCENT` (the lower one is 10 less) |
| How late its own work starts (in Node and Python the event loop) | 500 ms | 100 ms | `OVERLOAD_DELAY_MS` (the lower one is a fifth) |
| Requests that are open now | 200 | 150 | `OVERLOAD_OPEN_REQUESTS` (the lower one is three quarters) |

- **PROD-LOAD-02a** One value above its limit is enough to refuse. The delay counts only when it is too long at two looks in a row: one slow calculation is over before refusing would help. Open requests are
  counted at every request. All of them are below their lower limit for 5 seconds before it accepts again.
- **PROD-LOAD-02b** The numbers are defaults in the code. `project.yml` changes them per app (`limits`), and the tool writes them into the Compose files.
- **PROD-LOAD-02c** "Memory it has used" is what the app can't give back. Files that Linux keeps in memory for later don't count. A runtime that keeps free memory for later, as Java does, isn't full: there it is measured after the last
  cleaning.

## PROD-LOAD-03 How it refuses

- **PROD-LOAD-03a** The answer is `503` with the shared code `OVERLOADED` (DES-ERR-03b) as Problem Details, and `Retry-After: 10`. It is given before anything else is done:
  before the login is checked, the body is read or the database is asked.
- **PROD-LOAD-03b** Requests that are already open are finished.
- **PROD-LOAD-03c** Never refused: `/health/*`, or Docker would restart the app in the middle of the load, and `/v1/operations/*`, so that the
  [operations console](../../choices/operations-console/index.md) still works.
- **PROD-LOAD-03d** While it refuses, the app takes no new jobs or messages either. They wait in their queue.

## PROD-LOAD-04 The user sees a clear message

- **PROD-LOAD-04a** Web and mobile apps show: *"We are very busy right now. Please try again in a moment."* It is the text of the code `OVERLOADED`, in every language of the
  app.
- **PROD-LOAD-04b** The message is there at once, not after a long spinner. While the user looks at the page, it loads again after the time in `Retry-After` plus a random part of
  up to 5 seconds, until it works. Without the random part, everybody comes back at the same moment. Only reads (`GET`) are repeated: anything that changes data waits for the user.
- **PROD-LOAD-04c** When an app gives no answer at all, Caddy gives the same `503`, code and header, because an app that has crashed can't. A website shows a small page with the
  message. Both are in the [gateway's file](../infrastructure/gateway-caddy.md).
- **PROD-LOAD-04d** A web app on another address must be able to read the answer. So the refusal comes after CORS, has its headers, with
  `Access-Control-Expose-Headers: Retry-After`, and a preflight (`OPTIONS`) is never refused. Otherwise the browser tells the app only "no connection".
- **PROD-LOAD-04e** The apps don't report it to the error tracker. The backend says so already (PROD-LOAD-05), once instead of a thousand times.

The guide's files do this: [load-again.ts](../../choices/stack/react/templates/http/load-again.ts) in React and
[retry_failed_load.dart](../../choices/stack/flutter/templates/lib/shared/http/retry_failed_load.dart) in Flutter.

## PROD-LOAD-05 It says so

| `event.name` | Level | When | Fields |
|---|---|---|---|
| `app.overloaded` | `WARN` | It begins to refuse | `reason` (`memory`, `delay`, `open_requests`), `memoryPercent`, `delayMs`, `openRequests`, `runningTasks` (PROD-HEAVY-05) |
| `app.recovered` | `INFO` | It accepts again | `refusedRequests`, `durationSeconds` |
| `app.memory_leak` | `ERROR` | It restarts, see below | `memoryPercent`, `durationSeconds` |

- **PROD-LOAD-05a** Metrics: `app.overload.active` (0 or 1) and the counter `app.requests.refused` (`{request}`).
- **PROD-LOAD-05b** After 5 minutes of refusing because of memory, with fewer than 5 open requests, the app stops cleanly ([PROD-STOP-01](stopping.md)) with exit code `1`, and Docker starts
  it again.

## PROD-LOAD-06 Better than refusing

- **PROD-LOAD-06a** Reports, imports, exports and other heavy work are jobs in a queue, with a fixed number at the same time ([async](../../choices/async/index.md)). Ten exports then
  take longer, and nobody else notices.
- **PROD-LOAD-06b** Every list has a largest page size (API-DES), and every upload a largest size (DEP-FILE-13).

## Setup: NestJS

The folder and `main.ts` are in [Stopping an app cleanly](stopping.md): `protectApp(app)` also does this page. It puts itself before NestJS, so the refusal needs no exception filter, login or
body parser.

- **Another origin:** the refusal has the CORS headers for the origins in `CORS_ORIGINS` (SEC-HTTP-04). An app that has its list elsewhere passes it:
  `RunningModule.forRoot({ ...runningSettings, corsOrigins: [webOrigin] })`. Add `exposedHeaders: ["Retry-After"]` to `app.enableCors()`, for the other answers.
- **Add `OVERLOADED` to `contracts/errors.yaml`**, with the title "Too much load at the moment".
- **Jobs** pause by themselves with the [messaging templates](../../choices/async/index.md). For another library, see [Heavy tasks](heavy-tasks.md).
- **How the memory is measured:** Node gives its objects a limit of its own, 259 MB in a container with 512 MB. Buffers are outside of it and fill the container. The fuller of the two counts, without files that
  Linux keeps in memory. Above the limit, the app first throws away its garbage and measures again. That takes about 0.1 seconds for 200 MB, and never more than a twentieth of the time.
- **One late start isn't load.** `delay` counts when it was above the limit at two looks in a row. A single long calculation is only logged, as `app.blocked`.
- **What it can't prevent:** a request that fills the memory in less than a second. The app then ends, and Docker starts it again.

*Checked: NestJS 12.7 with Express and Fastify in `node:24-alpine` with 512 MB (2026-12-25). Refusing began about a second after the memory was filled with objects, and with buffers. Refused requests were answered in a few
milliseconds, also with a body of 5 MB, while `/health/ready`, `/v1/operations/` and a preflight still worked. The app accepted again 10 to 13 seconds later. 1.5 GB of garbage in a row
didn't make it refuse. Of 60 requests at once with a limit of 20, exactly 40 were refused. A leak ended it with exit code 1, and Docker started it again (with 6 seconds instead of 5 minutes). Not tried: days of real load.*

## Setup: FastAPI

The folder and `main.py` are in [Stopping an app cleanly](stopping.md#setup-fastapi): `add_running(app)` also does this page.

- **The order matters.** `add_running` comes after every other middleware, so it refuses before all of them. Only `CORSMiddleware` comes after it. The app doesn't start when the order is wrong, or when
  `expose_headers=["Retry-After"]` is missing.
- **Add `OVERLOADED` to `contracts/errors.yaml`**, with the title "Too much load at the moment".
- **Jobs** pause by themselves with Procrastinate and `running_worker`, see [Heavy tasks](heavy-tasks.md#setup-fastapi). Another worker asks `running.takes_jobs` before it takes the next job.
- **How the memory is measured:** what the container uses of its `mem_limit`, without files that Linux keeps in memory. Without a limit, as on a developer's computer, memory never counts. When it
  is nearly full, the app first gives free memory back to Linux, because Python keeps it.
- **While one calculation blocks the app, it can't refuse either.** Those requests wait until it is over.
- **What it can't prevent:** a request that fills the memory in less than a second. The app then ends, and Docker starts it again.

*Checked: FastAPI 0.168 in `python:3.14-slim` with 512 MB (2026-12-25). With 86% of the memory used, 200 refusals took 2 milliseconds each and 27 at most, while `/health/ready`, `/v1/operations/` and a preflight still worked. The refusal
had the CORS headers. After a request that filled the memory, the app accepted again 6 seconds after its end. Of 50 requests at once with a limit of 20, exactly 30 were refused. With more calculations than it could do, it refused after 2 seconds; one
calculation of 3 seconds didn't make it refuse. A leak ended it with exit code 1 after an open request got its answer, and Docker started it again (with 12 seconds instead of 5 minutes). Not tried: days of real load.*

## Setup: Spring Boot

The folder and `application.yml` are in [Stopping an app cleanly](stopping.md#setup-spring-boot). A filter before all others refuses, so also before Spring Security.

- **Another origin:** the app has one bean named `corsConfigurationSource`, which reads `CORS_ORIGINS` (SEC-HTTP-04). Spring Security uses this name too. The refusal takes its headers from it, and adds
  `Access-Control-Expose-Headers: Retry-After`. `@CrossOrigin` on a controller isn't seen here.
- **Add `OVERLOADED` to `contracts/errors.yaml`**, with the title "Too much load at the moment".
- **Virtual threads are on**, and must stay on. With Tomcat's 200 threads, 200 open requests would leave nobody to refuse the next one, or to answer the health check.
- **The delay** is how late a new virtual thread starts. It grows when more calculations run than the server has processors.
- **Jobs** pause by themselves with db-scheduler. For RabbitMQ, Kafka or another library, write a bean that implements `PausableJobs`.
- **How the memory is measured:** the fuller of the heap and the container. The heap's free part and files that Linux keeps in memory don't count. Above the limit, Java first throws away its garbage and measures again,
  for at most a twentieth of the time.
- **What it can't prevent:** a request that fills the memory in less than a second. It gets an `OutOfMemoryError`.

*Checked: Spring Boot 4.1.1, Java 25 in `eclipse-temurin:25-jre` with 512 MB and `-XX:MaxRAMPercentage=75` (2026-12-25). 3 GB of garbage in a row didn't make it refuse. With 345 MB of objects it did, and half of the 100 refusals took less than 32 milliseconds, the
slowest 0.9 seconds, while `/health/ready`, `/v1/operations/` and a preflight still worked. It accepted again 5 to 6 seconds after the request had ended. Of 50 requests at once with a limit of 20, exactly 30 were refused. 40 long calculations at once
made it refuse because of the delay. A leak ended it with exit code 1 after an open request got its answer, and Docker started it again (with 12 seconds instead of 5 minutes). Not tried: Spring Security, `PausableJobs` for RabbitMQ and Kafka, and days of
real load.*
