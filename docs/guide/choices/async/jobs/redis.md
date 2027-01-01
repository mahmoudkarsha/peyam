# Jobs in Valkey or Redis

`async.jobs: redis`. Jobs wait in the memory of Valkey or Redis. It needs `valkey` or `redis` among the app's [databases](../../database/in-memory/index.md).

## How it works

A list in memory is much faster than a table, and doesn't bother the database. But it is a **second place**. The order is in Postgres and its job in Valkey, and no transaction covers both.
So the job goes through the outbox:

```mermaid
flowchart LR
  use["place order"] -->|"one transaction"| db[("orders + outbox")]
  db -->|"loop"| queue[("valkey-store")] --> worker["worker"]
```

In a NestJS app, **BullMQ** does the work with the list. It is a library and not a server: the loop and the worker run in the app itself, next to the requests. Nothing more is deployed.

```mermaid
flowchart LR
  subgraph api["the api container"]
    http["requests"]
    worker["BullMQ worker"]
  end
  http -->|"outbox"| store[("valkey-store")] --> worker
```

## ASYNC-REDIS-01 The store, never the cache

Jobs are in `valkey-store` (`MEMORY_STORE_URL`), which writes to disk. The cache throws away what it has no room for, and would throw away jobs (DATA-MEM-02).

## ASYNC-REDIS-02 The library

- **ASYNC-REDIS-02a** NestJS: [BullMQ](https://docs.bullmq.io), inside the [template](../templates/nestjs/messaging/bullmq/bullmq-broker.ts). The use cases know `Outbox`, and never BullMQ.
- **ASYNC-REDIS-02b** FastAPI: the library of the [in-memory page](../../database/in-memory/index.md) (DATA-MEM-06). What holds for queues is there too (DATA-MEM-05).
- **ASYNC-REDIS-02c** Spring Boot: there is none that we recommend. Use `database`.

## ASYNC-REDIS-03 Settings

- **ASYNC-REDIS-03a** The `id` of the message is also the ID of the job, so that sending it twice makes one job.
- **ASYNC-REDIS-03b** Eight tries with a growing pause, together about 20 minutes. Failed jobs stay, those that are done are deleted: in BullMQ `attempts: 8`, `backoff: { type: "exponential", delay: 10_000 }`,
  `removeOnComplete: true`, `removeOnFail: false`.
- **ASYNC-REDIS-03c** After a crash of the server, the jobs of about the last second may be gone. For work that must never get lost, use `database`.
- **ASYNC-REDIS-03d** Keys start with the app's name, `prefix: "api:bull"`: the app's login reaches no others (DATA-MEM).
- **ASYNC-REDIS-03e** Each kind of job has a queue of its own, so that many slow exports don't hold up the emails.
- **ASYNC-REDIS-03f** Of one kind of job, one organization gets at most half of the places in each copy of the app (TENANT-08), or `perOrganization` of the subscription. The template does this: a job over the
  limit comes again after 2 to 4 seconds, without being counted as a try. BullMQ's own groups are only in its paid version.

## ASYNC-REDIS-04 When the worker moves out

At first the worker is in the app (ASYNC-RUN-01). When the jobs slow down the requests, the same code runs in a second container that starts only the workers: `worker: own-container` (ASYNC-RUN-01b). Nothing else changes in the code, because both know the same queues. The runbooks have to stop
that container too (ASYNC-RUN-01f).

## The failed ones

The app counts them every minute, and logs an error when there are any. After the mistake is fixed, `retryFailed()` in the template sends all of them again.

*Tried with BullMQ 6.9 and the guide's own Valkey, inside a NestJS 12 app: a transaction that was undone, 300 jobs with two copies of the app, a job that came twice, one that always fails and is done after the fix, a stop in
the middle of a job, a login that tries to reach another app's queues, and a restart of Valkey.*
