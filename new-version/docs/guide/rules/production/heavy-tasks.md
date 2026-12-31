# Heavy tasks

Part of [Running in production](index.md).

## How it works

An [overloaded](overload.md) app protects itself, but it doesn't say **why** it was overloaded. Usually it is one kind of work: an export of a whole table, a query without an
index, or an import that somebody started five times. This page is about finding it.

What can't be measured is how much memory one task takes, because all tasks share the memory of one app. What can be measured is how long each one takes, how much it loads, and what was
running at the bad moment. Together that is nearly always enough.

```mermaid
flowchart LR
  request["Slow request"] --> trace["Trace"]
  job["Slow job"] --> line["Log line with event.name"]
  rows["Very large result"] --> line
  blocked["Blocked app"] --> line
  query["Slow query"] --> dblog["The database's log"]
  trace & line & dblog --> see["Heavy tasks dashboard,<br/>or a search in the logs"]
```

## PROD-HEAVY-01 Slow requests

Requests above 1 second are kept as traces (OBS-TRC-04), which show where the time went. With `observability: basic` there are no traces, so the app logs them: `WARN`, `event.name:
request.slow`, with `route` (`GET /v1/orders/{id}`, never the real address), `status` and `durationMs`. A [stream](../api/streaming.md) is open for long by design, so it isn't logged.

## PROD-HEAVY-02 Jobs report themselves

- **PROD-HEAVY-02a** Every job and every handled message is measured: the histograms `job.duration` and `job.wait` (in seconds, how long it waited in the queue), with `job.name` and
  `job.outcome` (`done`, `failed`).
- **PROD-HEAVY-02b** A job that takes longer than 60 seconds (`HEAVY_JOB_SECONDS`) is logged **while it runs**: `WARN`, `event.name: job.slow`, with `job`, `jobId`, `attempt` and
  `durationMs`. So a job that never ends is seen too.
- **PROD-HEAVY-02c** A job that is slow by design has its own number where it is defined.

## PROD-HEAVY-03 Slow queries

- **PROD-HEAVY-03a** The database logs every query above 500 ms, with its text but **without its values**: they are personal data (OBS-LOG-06). Where it can't leave the values out, it logs
  no queries, and shows the slow ones in another way: see [Setup: databases](#setup-databases).
- **PROD-HEAVY-03b** A query of an app is ended after 30 seconds, so a mistake can't keep the database busy for hours. Migrations and backups have a login of their own, without this
  limit.
- **PROD-HEAVY-03c** Code sends the values of a query apart from its text (`where email = $1`), never written into it. That is also what stops SQL injection (SEC-IO).

## PROD-HEAVY-04 Very large results

A query that gives the app more than 5,000 rows (`HEAVY_RESULT_ROWS`) is logged: `WARN`, `event.name: result.large`, with `rows` and the `route` or `job`. Such a result fills the memory, and
the page size limit was forgotten somewhere. Exports read in parts instead.

## PROD-HEAVY-05 What was running

- **PROD-HEAVY-05a** Each app keeps a list of what is running: requests (`route`) and jobs (`job`), each with its start. Nothing else is kept, so it costs almost nothing.
- **PROD-HEAVY-05b** When the app becomes overloaded, the line `app.overloaded` has `runningTasks`: grouped by name, with how many there are and the age of the oldest, at most 20:
  `[{ "name": "job export-orders", "count": 3, "oldestSeconds": 240 }]`. The one with the oldest comes first.

## PROD-HEAVY-06 Code that blocks the app

In Node and in Python's `async` code, one long calculation stops every other request. When the app's own work starts more than 500 ms late, it is logged: `WARN`, `event.name: app.blocked`, with
`delayMs` and `runningTasks`, at most once in 10 seconds. The cure is a job in another process, or a thread for the calculation.

## Setup: NestJS

The folder and `main.ts` are in [Stopping an app cleanly](stopping.md). Requests, the list and `app.blocked` need nothing more.

**Jobs.** With the [messaging templates](../../choices/async/index.md), one line connects them: `MessagingModule.forRoot({ …, watch: RunningJobs })`. A job that is slow by design has
`slowAfterSeconds` in its subscription. With pg-boss, or any other library, each job goes through `RunningJobs`:

```ts
const name = "send-confirmation";
const start = () =>
  void boss.work(name, { includeMetadata: true }, async ([job]) => {
    await jobs.run({ name, id: job.id, attempt: job.retryCount + 1, sentAt: job.createdOn }, () => sendConfirmation(job.data));
  });
start();
jobs.pauseWithApp({ pause: () => void boss.offWork(name, { wait: false }), resume: start });
```

**Very large results.** `LargeResults` is injected where the connection is made. Reading with a cursor or a stream isn't counted.

| Library | Setup |
|---|---|
| Drizzle | `drizzle({ client: watchPostgres(new Pool({ connectionString }), results) })` |
| MikroORM | `driverOptions: { onPoolCreated: (pool) => watchPostgres(pool, results) }` |
| Mongoose | `connectionFactory: (connection) => watchMongoose(connection, results)`, before the models are made |

*Checked: NestJS 12.7 (2026-12-25). Slow requests with their route in Express and Fastify, and none of these lines when traces are sent. Slow jobs while they ran. The metrics, at a small receiver for OpenTelemetry. Results of 7,000 rows
with Drizzle 0.45 (also in a transaction), MikroORM 7.2 and Mongoose 9.13, in requests and in jobs. BullMQ 6.9, RabbitMQ 4.4 and Kafka 4.4 took nothing new during an overload and went on after it. After a stop, the jobs that
were cut off came again, with BullMQ after 30 seconds. pg-boss 12.43 was tried without NestJS. Not tried: `@nestjs/mongoose` and `@mikro-orm/nestjs` themselves.*

## Setup: FastAPI

The folder and `main.py` are in [Stopping an app cleanly](stopping.md#setup-fastapi). Requests, the list and `app.blocked` need nothing more.

**Jobs.** With Procrastinate, `running_worker` in the `lifespan` measures them, and pauses them during an overload:

```python
@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with queue.open_async(), running_worker(queue, concurrency=5):
        yield
    await engine.dispose()

@queue.task(name="import-all", retry=RetryStrategy(max_attempts=10, exponential_wait=5))
async def import_all() -> None:
    job_may_take(600)  # slow by design: the first line of the job
```

- **Every task needs a `retry`.** That is what brings a job back that was cut off by a stop. Without it, Procrastinate counts the job as failed. The try that was cut off counts.
- Procrastinate writes the arguments of each job into the log. `running_worker` takes them out, because they can be personal data.
- With another library, each job goes through `with running_job("export-orders", job_id, waited_seconds=…):`.

**Very large results.** One line where the connection is made. Reading in parts isn't counted.

| Library | Setup | Reading in parts |
|---|---|---|
| SQLAlchemy | `watch_sqlalchemy_results(engine)` | `await connection.stream(…)` |
| PyMongo, Beanie | `AsyncMongoClient(url, event_listeners=[MongoResults()])` | `with reading_in_parts():` around the loop |

*Checked: Python 3.14 (2026-12-25). Slow requests with their route, and none of these lines when traces are sent. Slow jobs while they ran. Procrastinate 3.12 took nothing new during an overload and went on after it, and after a stop two jobs that were cut
off, one of them in a thread, came again. Results of 7,000 rows with SQLAlchemy 2.1 and `asyncpg`, `psycopg`, and with PyMongo 4.20. The names of the metrics in the Prometheus exporter of the Collector. Not tried: Beanie itself, and Procrastinate with its tables in
the schema `jobs`.*

## Setup: Spring Boot

The folder and `application.yml` are in [Stopping an app cleanly](stopping.md#setup-spring-boot). Requests and the list need nothing more. There is no `app.blocked`: a calculation in one thread doesn't stop the others. Too many
at once show as `app.overloaded` with the reason `delay`.

**Jobs.** With db-scheduler, nothing more is needed: they are measured, and paused during an overload. With any other library, each job or message goes through `RunningJobs`, and a bean that implements
`PausableJobs` pauses the library:

```java
jobs.run("import-all", message.id(), attempt, waited, () -> {
  jobs.mayTake(Duration.ofMinutes(10)); // slow by design: the first line of the job
  return importAll();
});
```

A job that a stop cuts off is interrupted, and db-scheduler runs it again as its `FailureHandler` says. A one-time job without one comes again after 5 minutes.

**Very large results.** `LargeResults` looks at the app's `DataSource`, so it sees plain SQL and JPA. An export that sets a fetch size reads in parts, and isn't counted. For MongoDB there is nothing yet.

*Checked: Spring Boot 4.1.1 with Java 25 (2026-12-25). Slow requests with their route. Slow jobs while they ran. db-scheduler 17.3 took nothing new during an overload and went on after it, and a job that a stop cut off was put back. Results of 7,000 rows with
`JdbcTemplate` and Hibernate 7.4. Not tried: the metrics and log lines through the OpenTelemetry agent, Spring Data, RabbitMQ and Kafka.*

## Setup: databases

`guide update` writes all of this. What differs is how well a database can hide values:

| Database | Slow queries | The 30 seconds |
|---|---|---|
| Postgres, TimescaleDB, pgvector | In the log, and in the list below. With MikroORM only in the list | For the login of each app |
| MongoDB | Not in the log, because it would show the values | For reading, for every login but the owner's and the backups' |

### Postgres: the log

The Compose files start Postgres with these settings, so a database that already has data gets them with the next deploy:

| Setting | Why |
|---|---|
| `log_min_duration_statement=500` | Logs a query that takes longer. `POSTGRES_SLOW_QUERY_MS` changes it on a server, and `-1` turns it off |
| `log_parameter_max_length=0`, `log_parameter_max_length_on_error=0` | Leaves out the values that were sent apart from the text |
| `log_error_verbosity=terse` | Without it, two users with the same address give the line `Key (email)=(ana@example.com) already exists`. The app still gets this detail |
| `shared_preload_libraries=pg_stat_statements` | The list of the slowest queries |

```text
LOG:  duration: 601.686 ms  execute <unnamed>: select … from people where email=$1
```

**MikroORM writes the values into the text itself**, and Postgres can't take them out again. So for a NestJS app with `domain: rich` or `ddd`, the tool sets `log_min_duration_statement=-1` and
`log_min_error_statement=panic`: no text of any query is in the log. Leave `POSTGRES_SLOW_QUERY_MS` empty there. The same goes for plain SQL with a value written into it.

### Postgres: the list of the slowest

`pg_stat_statements` counts every query, and puts `$1` in the place of **every** value, also those that MikroORM wrote. It is better than the log for finding what costs most. In a terminal of the database's container:

```bash
psql -U postgres -c "select calls, round(mean_exec_time) as mean_ms, round(max_exec_time) as max_ms, left(query, 100) as query
  from pg_stat_statements order by total_exec_time desc limit 20"
```

`select pg_stat_statements_reset()` starts it again, for example after a release.

### Postgres: a database that already has data

The settings come with the next deploy. The other two parts are made on the first start only (DEP-DB-03d), so run them once by hand, on staging first. Repeat the second line for the login of every
other app, such as `shop_billing_app`:

```bash
psql -U postgres -c "create extension if not exists pg_stat_statements"
psql -U postgres -c "alter role shop_app set statement_timeout = '30s'"
```

The time limit holds for new connections, so restart the apps afterwards. A query that needs longer by design says so itself, in its transaction: `set local statement_timeout = '5min'`.

### MongoDB

- **No slow queries in the log.** MongoDB writes the whole filter into such a line, with its values. Only the paid edition can hide them. Its default would log everything above 100 ms, so the image turns it off
  (`--slowOpSampleRate 0`).
- **Finding them anyway.** The traces and the line `request.slow` say which route it is. Then look in the database for a short time, with `mongosh` as `root`:

  ```js
  use shop
  db.setProfilingLevel(1, { slowms: 500, sampleRate: 1 })
  db.system.profile.find({}, { ns: 1, millis: 1, planSummary: 1, docsExamined: 1, nreturned: 1 }).sort({ millis: -1 }).limit(20)
  db.setProfilingLevel(0, { sampleRate: 0 })   // turn it off again
  db.system.profile.drop()
  ```

  `COLLSCAN` with many `docsExamined` and few `nreturned` is a missing index. During this time the values are in the log and in `system.profile`, so keep it short. A restart turns it off too.
- **30 seconds for reading** (`defaultMaxTimeMS`). The health check sets it, so a database that already has data gets it as well (`limits.js`). A limit that you set by hand stays. The owner's and the backups' logins get the role
  `noTimeLimit`. MongoDB has no such limit for writing: an app sets `maxTimeMS` itself for a large `updateMany`. A query that needs longer sets its own `maxTimeMS` too.

### ArcadeDB, Memgraph, Valkey and Redis

They have no setting from this guide yet. Their slow queries show up as slow requests and jobs.

## Setup: the dashboard

With `observability: in-project`, Grafana has the dashboard **Heavy tasks**: overloaded apps and refused requests, requests above 1 second, how long jobs run and wait, the lines above from the logs, memory, and the
disk. The [alerts](../../choices/observability/telemetry/alerts.md) lead to it. Slow queries aren't there: the databases' logs stay on the server. With `external`, import the same file into your own Grafana:
heavy-tasks.json.

*Checked on 2026-12-25 with Postgres 17.11, TimescaleDB 2.32.3 and MongoDB 8.0.34, started from the generated Compose files or the images:*

- *Postgres: a slow query of `pg` 8 and Drizzle 0.45 was logged without its value, and the one of MikroORM 7.2 with it. In `pg_stat_statements` none had one. The app's login was stopped by the time limit; the owner's and the backups' weren't.*
- *MongoDB: with the defaults, the values were in the log; with sample rate 0, there was no line. The health check set the limit in a database that already had data. The app's query was ended, and those of the owner, of the
  backup login, and of the app with its own `maxTimeMS` were finished. A backup and a restore worked with the limit on.*
- *Grafana 13.4 with Prometheus, Loki, Tempo and the Collector: the dashboard and the alerts loaded, and with sample data every panel but the memory of Java and Python showed it, and the alerts fired.*
- *Not run: TimescaleDB with the security updates of its Dockerfile, SQLAlchemy and Hibernate.*
