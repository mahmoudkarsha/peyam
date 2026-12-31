# In-Memory: Valkey and Redis

Part of [Databases](../index.md). The options `valkey` and `redis`.

| Option | Choose it when |
|---|---|
| `valkey` (default) | Always, unless the next line is true. It is free under the BSD licence, and the usual Redis libraries work with it |
| `redis` | The app needs something that only Redis 8 has built in, such as its search or JSON commands |

Both keep simple values under a key, in memory, and answer in less than a millisecond. Valkey began in 2024 as a copy of Redis, so
almost everything is the same: the commands, the libraries and the rules on this page. **A project uses one of them, not both.**

## How it works

"Redis" is used for two very different jobs, and most accidents come from doing both in one container:

| | **Cache** | **Store** |
|---|---|---|
| Holds | Copies of something slow to get: a product page, an exchange rate | Things that exist nowhere else: waiting jobs, sessions, counters |
| When it is lost | The app is slower for a minute | Emails aren't sent, people are logged out |
| When the memory is full | Throw away what was used least | Never throw anything away: refuse the write, so somebody notices |
| On disk | Nothing | Every write |
| Backup | None | Daily |

The setting for "memory is full" is for the whole container. With jobs and cached pages in one container, either the cache fills the
memory until no job can be added, or waiting jobs are quietly thrown away. So each role has its own container.

```mermaid
flowchart LR
  api -->|login api| cache[("valkey-cache<br/>may forget")]
  api -->|login api| store[("valkey-store<br/>must not forget")]
  store --> vol[/"volume valkey-store-data"/]
  backup["valkey-store-backup"] -->|login backup| store
```

## DATA-MEM-01 It needs an ADR, and Postgres is tried first

- **DATA-MEM-01a** The ADR names `DATA-MEM-01` and says which role is needed and why Postgres isn't enough. Often it is:

  | Need | Without an in-memory database |
  |---|---|
  | A queue with up to some hundred jobs per second | A table, read with `for update skip locked` |
  | Sessions | A table |
  | A cache in an app with one container | A map in the app's memory, with a limit |

- **DATA-MEM-01b** It is worth it when several containers of an app must share a cache, a counter or a rate limit, or when a queue
  library that needs it (BullMQ) saves a lot of work.
- **DATA-MEM-01c** It is never the home (DATA-MANY-02) of business data such as orders. A crash can lose the last second of writes.

## DATA-MEM-02 Two roles, two containers

- **DATA-MEM-02a** The service is called `valkey-cache` or `valkey-store` (`redis-cache`, `redis-store`). A project has the ones it
  needs. The image is the same, and `MEMORY_ROLE` sets how it behaves:

  | `MEMORY_ROLE` | On disk | When the memory is full |
  |---|---|---|
  | `cache` | Nothing | The least used keys go (`allkeys-lru`) |
  | `store` | Every second (`appendonly yes`), in a volume | Writes fail (`noeviction`) |

- **DATA-MEM-02b** `MEMORY_SIZE` is always set. Without a limit, it takes the server's memory until the server stops a process, which is
  often the database. The container's own limit is about twice as much, because saving and copying need room.
- **DATA-MEM-02c** Emptying the cache at any moment MUST be harmless. When the cache can't be reached, the app logs a warning and reads
  from the home. An integration test does this.
- **DATA-MEM-02d** When the store holds the sessions and can't be reached, the readiness check fails, as for the database ([OBS-HEALTH-02a](../../../rules/observability/health.md)). When it holds only jobs
  or counters, the app stays ready: jobs wait in the outbox, and a limit that can't be counted lets the request through.

## DATA-MEM-03 Keys, and who may read them

- **DATA-MEM-03a** A key is `<app>:<feature>:<what>:<id>`, in kebab-case: `api:catalog:product:0192…`. The first part is the app's
  folder name, from the first day, also when there is only one app.
- **DATA-MEM-03b** Each app logs in with its own name and password. The server lets it use only keys and channels that start with its
  name, and refuses the commands that stop the server or go through every key (`FLUSHALL`, `KEYS`, `CONFIG`). Names of keys aren't a
  secret: `SCAN` shows those of other apps. So a key never holds an email address or a token.
- **DATA-MEM-03c** Every key in the **cache** has an expiry time, set in the same command as the value (`SET … EX 300`). The feature's
  README says how old its data may be.
- **DATA-MEM-03d** A key that was written by an old version of the app must not break the new one. When the shape of a value changes, so
  does its key: `api:catalog:product-v2:…`.
- **DATA-MEM-03e** Personal data in it is listed with the feature's personal data, and is deleted with the person
  ([SEC-PII](../../../rules/security/personal-data.md)).

## DATA-MEM-04 Caching

- **DATA-MEM-04a** The app reads the cache first. When the value isn't there, it reads the home and puts the value in the cache for next
  time. After a change, it **deletes** the key, after the commit. It doesn't write the new value: two changes at once could then leave
  the older one.
- **DATA-MEM-04b** Only something that was measured to be slow is cached. Every cache is a place where people can see old data.
- **DATA-MEM-04c** An answer that depends on who asks has the user's or the organization's ID in its key. Without it, one customer sees
  another one's data.
- **DATA-MEM-04d** Caching is in the layer for data access. The domain doesn't know about it.

## DATA-MEM-05 Queues

- **DATA-MEM-05a** A job may run twice: a worker can stop just after the work and before saying so. So its work is safe to repeat
  (DATA-SCH-08c).
- **DATA-MEM-05b** Adding a job isn't part of a database transaction. When a job must not get lost, it goes through the outbox
  (DATA-SCH-08), and the worker of the outbox adds it to the queue.
- **DATA-MEM-05c** A job holds IDs, not whole objects. The worker reads the newest state.
- **DATA-MEM-05d** A job that keeps failing ends in a list of failed jobs, after a fixed number of tries with a growing pause. An alert
  tells when that list isn't empty.

## DATA-MEM-06 Libraries

| Stack | Cache and counters | Queues |
|---|---|---|
| NestJS | `ioredis` | BullMQ (`@nestjs/bullmq`), with `prefix: "api:bull"` |
| FastAPI | `redis` (`redis.asyncio`) | `arq`, or a table in Postgres |
| Spring Boot | Spring Data Redis (Lettuce) | A table in Postgres |

The address names the login: `redis://api:<password>@valkey-store:6379`.

## Several backends

How they share is a choice (DEP-DB-08), and `shared` is the default. Then `MEMORY_APPS: "api billing"` gives each its login
and its keys. There is no `database-per-app`: the numbered databases inside one server aren't kept apart by rights. With
`container-per-app`, the services of a further backend have its name: `valkey-cache-billing`.

## Backup and restore

- **DATA-MEM-07a** The cache has no backup. The store has `valkey-store-backup` (DEP-BAK), which copies it while it is in use. The rule
  that a much smaller backup is refused (DEP-BAK-05d) doesn't apply, because a queue is empty at times.
- **DATA-MEM-07b** Think before restoring a queue: yesterday's jobs would run **again**. Restore sessions and counters, and delete
  jobs that were already done.

## Templates

| File | Copied to | Rules |
|---|---|---|
| docker/valkey/ or [docker/redis/](../../../../../infra/docker/redis/Dockerfile), with [start.sh](../../../../../infra/docker/redis/start.sh) | `infra/docker/valkey/` or `infra/docker/redis/` | DATA-MEM-02, 03 |
| docker/valkey-backup/ or [docker/redis-backup/](../../../../../infra/docker/redis-backup/Dockerfile), with [source.sh](../../../../../infra/docker/redis-backup/source.sh) | `infra/docker/<name>-backup/` | DEP-BAK-04 |

## Enforcement

`guide check` fails when there is no ADR, when a project uses both, when a server has neither the cache nor the store, or when a store has
no backup.

*Checked with Valkey 9.2.2 and Redis 8.12.2:*

- *An app's login could use its own keys. Another app's key was refused, also from a Lua script, and so were `KEYS` and `FLUSHALL`.*
- *12 MB written into a cache of 8 MB: every write worked, and the oldest keys were gone. Jobs in the store survived a restart.*
- *BullMQ 6.9 worked with `prefix: "api:bull"`: normal, delayed and repeating jobs. Without the prefix, it was refused.*
- *The four images had no fixable `HIGH` or `CRITICAL` findings.*
- *Not run: arq and Spring Data Redis.*
