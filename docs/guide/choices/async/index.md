# Async

**Choice, per project with a backend.** What a backend does later, or tells others. Setting: `async:` in [`project.yml`](../../project-file.md), with two keys:

```yaml
async: { jobs: database, events: none }
```

## How it works

A user places an order. The app saves it, sends an email, and makes a PDF. The order must be saved before the answer. The email needn't: when the mail server takes 8 seconds, why should the
user wait? So the app writes down "send this email", answers, and does it a moment later. That is a **job**.

Shipping also has to know about the order. Orders doesn't tell shipping what to do. It says what **happened**: "order placed". Shipping listens, and next month the loyalty points listen
too, and nobody changes orders for that. That is an **event**.

```mermaid
flowchart LR
  subgraph api["api"]
    use["place order"] --> table[("orders + outbox")]
  end
  table -->|"job: send-confirmation<br/>one worker does it"| worker["api's worker"]
  table -.->|"event: order-placed<br/>whoever wants it"| shipping & points["loyalty points"]
```

| | Job | Event |
|---|---|---|
| Says | "Do this" | "This happened" |
| Name | An order: `send-confirmation` | The past: `order-placed` |
| Receivers | Exactly one, in the **same** app | None, one or many, in other apps |
| Without a receiver | A mistake: the work is lost | Fine |
| Setting | `async.jobs` | `async.events` |

Events **inside** one app need nothing from here: they are a call in the process (see the app's [architecture](../architecture/index.md)).

### Why messages get lost or arrive twice

Two places can't be changed in one transaction: the database and the thing that carries messages. When the app saves the order and then crashes, nobody hears of it. When it sends first and
the saving fails, everybody hears of an order that doesn't exist. The way out is the **outbox**: the message is saved as a row, in the *same transaction* as the order. A loop then sends the
rows.

The loop can crash between sending and noting "sent". Then it sends the message again. No system can avoid that, so every receiver must cope with a message that comes **twice**. It notes the
IDs of those it has done, again in the same transaction as the work: the **inbox**.

```mermaid
sequenceDiagram
  participant A as orders
  participant D as orders' database
  participant B as broker
  participant S as shipping
  participant E as shipping's database
  A->>D: one transaction: order + outbox row
  loop all the time
    D->>B: send the rows, note "sent"
  end
  B->>S: order-placed, id 7
  S->>E: one transaction: note id 7 + parcel
  B->>S: order-placed, id 7 again
  S->>E: id 7 is known: nothing to do
```

## ASYNC-01 Which one

| Setting | Option | Pick it when |
|---|---|---|
| `jobs` | `none` | There is no work for later yet |
| | `database` | The app has Postgres. The first choice: nothing more to run, and the job is saved together with the data |
| | [`redis`](jobs/redis.md) | Thousands of jobs a minute, and the app has Valkey or Redis. In NestJS with BullMQ, inside the app |
| | `rabbitmq` | The project has it for events anyway |
| `events` | `none` | No backend has to tell another one something |
| | `rabbitmq` | Backends tell each other what happened. The first choice |
| | `kafka` | Thousands of events a second, or receivers that read old events again |

Both are a further server that somebody has to look after, so an ADR names `ASYNC-RABBIT-01` or `ASYNC-KAFKA-01`.

## ASYNC-02 What belongs here

- **ASYNC-02a** In the request stays only what the answer needs. Sending emails, making files, and calls to slow systems are jobs.
- **ASYNC-02b** Not used: asking a question over messages and waiting for the answer. That is a call (sync), only slower and harder to follow.
- **ASYNC-02c** Not used: events as the only place where the data is (*event sourcing*). An event tells about data that a table has.

## ASYNC-MSG-01 Names

Kebab-case, after the app that sends it: `api.order-placed`, `api.send-confirmation`. An event is in the past, a job is an order.

## ASYNC-MSG-02 The form

Every message has the fields of [CloudEvents](https://cloudevents.io), a standard that tools and other companies know:

```json
{
  "specversion": "1.0",
  "id": "0198f3c2-…",
  "type": "api.order-placed",
  "source": "/api",
  "subject": "ord_4711",
  "time": "2026-12-25T10:15:00Z",
  "datacontenttype": "application/json",
  "organizationid": "0198f3c2-…",
  "data": { "orderId": "ord_4711", "customerId": "cus_12" }
}
```

- **ASYNC-MSG-02a** `data` has IDs and what the receivers need, not the whole entity. A job has only IDs, and reads the newest state itself.
- **ASYNC-MSG-02c** With [organizations](../multitenancy/index.md), `organizationid` says whose data it is about. The outbox takes it from the unit of work, and the receiver works only
  on that organization's data (TENANT-04b). Without organizations it is left out.
- **ASYNC-MSG-02b** No secrets, and no personal data that an ID could replace. Messages stay in lists of failed ones, and in backups of the outbox (SEC-PII).

## ASYNC-MSG-03 Sent through the outbox

- **ASYNC-MSG-03a** A message about a change is saved in the same transaction as the change ([DATA-SCH-08](../../rules/data/schema-design.md)). `jobs: database` does that by itself: its table *is* the outbox.
- **ASYNC-MSG-03b** Work that may get lost, such as warming up a cache, needs no outbox.
- **ASYNC-MSG-03c** Rows that were sent are deleted after 7 days, by a job.

## ASYNC-MSG-04 Arriving twice, and in any order

- **ASYNC-MSG-04a** Every receiver can get the same message twice. It notes the `id` in the same transaction as its work (`inbox`), or its work is safe to repeat by itself.
- **ASYNC-MSG-04b** A call to another system can't be undone with the transaction. It gets the message's `id` as its idempotency key (DES-CALL-03).
- **ASYNC-MSG-04c** Messages may overtake each other. `order-cancelled` can arrive before `order-placed`. A receiver for which that matters compares `time`, or asks for the newest state.
- **ASYNC-MSG-04d** The IDs in the inbox are deleted after 30 days.

## ASYNC-MSG-05 Changing a message

An event is a promise, like an API.

- **ASYNC-MSG-05a** The events of an app are in `contracts/<app>/events/`, one JSON Schema per event: `order-placed.json`. A project with one contract has them in `contracts/events/`.
- **ASYNC-MSG-05b** New fields may be added. Receivers ignore those they don't know.
- **ASYNC-MSG-05c** Removing or renaming a field, or changing its meaning, makes a new event: `api.order-placed.v2`. Both are sent until nobody listens to the old one.
- **ASYNC-MSG-05d** A test on each side checks the message against the schema.

## ASYNC-FAIL-01 Trying again

- **ASYNC-FAIL-01a** A message that fails comes again after a growing pause, and only so many times.
- **ASYNC-FAIL-01b** After that it goes to the **failed messages**, and the next one gets its turn. One broken message never stops the others.
- **ASYNC-FAIL-01c** What can never work, such as an order that was deleted, isn't tried again: the handler logs it and ends without an error.

## ASYNC-FAIL-03 A message that can't be sent

- **ASYNC-FAIL-03a** When the broker is down, all messages wait in the outbox, and are sent in their order afterwards.
- **ASYNC-FAIL-03b** When only **one** can't be sent, because nobody takes that job or it is too large, it waits alone: a minute, then two, at most an hour. The ones behind it go on. It is
  never thrown away, so it is sent by itself once its receiver exists.
- **ASYNC-FAIL-03c** After 5 tries it counts as failed, and somebody is told.

## ASYNC-FAIL-02 Somebody is told

- **ASYNC-FAIL-02a** The app counts the failed messages every minute, and more than none is an **error in the log**. That starts an alert (OBS), or is found by whoever reads the log.
- **ASYNC-FAIL-02b** A runbook says how to look at them, do them again after the mistake is fixed, or delete them.

## ASYNC-RUN-01 Where the work is done

- **ASYNC-RUN-01a** At first in the backend itself, next to the requests. That is one container less.
- **ASYNC-RUN-01b** Work that needs much memory or processor time slows down the requests. Then a **second container of the same image** does it: `worker: own-container` on the app's line in
  [`project.yml`](../../project-file.md). `guide update` adds `api-worker` to the Compose files, with the settings of `api`. `RUNS_RECEIVERS` says which of the two receives messages: `"false"` for the
  first, `"true"` for the second. The app passes it on as `MessagingModule.forRoot({ …, receives })`, and with a library of its own (pg-boss, Procrastinate) starts the receivers only then. Not another app:
  jobs belong to the app that sends them, and its login is the only one that reaches them.
- **ASYNC-RUN-01c** When the app stops, it takes no new messages, finishes those it has within 20 seconds, and gives back the rest.
- **ASYNC-RUN-01d** A job that runs at fixed times is started by the library's schedule, never by a timer in the code: with two copies of the app, a timer runs twice.
- **ASYNC-RUN-01e** Work that is due once, such as a reminder after three days, is a message with a time: `outbox.add({ …, sendAt })`. It waits in the outbox, so it survives a restart, a lost
  broker and an emptied queue. It can't be taken back: the receiver reads the newest state, and ends when there is nothing left to do.
- **ASYNC-RUN-01f** A second container of 01b writes too. It MUST be in the stop and start commands of the runbooks, next to its app, or it goes on writing during a restore
  ([DEP-BAK-10c](../../rules/backups/index.md)). The runbooks are created once. When the setting comes later, or the container is one of your own, add it by hand ([PROD-DOWN-01a](../../rules/production/production-down.md),
  [PROD-LOST-02](../../rules/production/lost-server.md)). `guide check` enforces this.

## In code

The use cases know `Outbox`, and never a library. For NestJS with Postgres there are templates in
[templates/nestjs/messaging/](templates/nestjs/messaging/outbox.ts):

| File | What it does |
|---|---|
| [message.ts](templates/nestjs/messaging/message.ts) | The form of a message |
| [outbox.ts](templates/nestjs/messaging/outbox.ts) | Saves messages with the change, and sends them |
| [inbox.ts](templates/nestjs/messaging/inbox.ts) | Does the work of each message once |
| [broker.ts](templates/nestjs/messaging/broker.ts) | What carries messages: an interface, so tests need no server |
| [intake.ts](templates/nestjs/messaging/intake.ts) | Holds messages back while the app is overloaded or stops |
| [job-watch.ts](templates/nestjs/messaging/job-watch.ts) | The connection to [src/shared/running/](../../rules/production/heavy-tasks.md), which measures the messages and pauses them. Optional |
| [database.ts](templates/nestjs/messaging/database.ts) | What it needs from the app's `UnitOfWork` ([TECH-DATA-06](../../rules/tech-stack/data-access.md)), which works with Drizzle and MikroORM |
| [messaging.module.ts](templates/nestjs/messaging/messaging.module.ts) | The NestJS module: sends the outbox, counts the failed messages, and stops cleanly |
| [bullmq/bullmq-broker.ts](templates/nestjs/messaging/bullmq/bullmq-broker.ts) | Jobs in Valkey or Redis, with BullMQ |
| [rabbitmq/rabbitmq-broker.ts](templates/nestjs/messaging/rabbitmq/rabbitmq-broker.ts) | RabbitMQ |
| [kafka/kafka-broker.ts](templates/nestjs/messaging/kafka/kafka-broker.ts) | Kafka |

They are copied to `src/shared/messaging/`, without what the project doesn't use. The tables, in a migration:

```sql
create table outbox (
  id              uuid primary key,
  kind            text not null check (kind in ('event', 'job')),
  type            text not null,
  subject         text not null,
  organization_id uuid,                               -- whose data it is about, if anybody's
  payload         jsonb not null,
  created_at      timestamptz not null,
  processed_at    timestamptz,                        -- when it was sent
  tries           integer not null default 0,         -- how often only this one couldn't be sent
  try_at          timestamptz not null default now()
);
create index outbox_kind_created_at_id_idx on outbox (kind, created_at, id) where processed_at is null;
-- Only with sendAt: otherwise each look at the outbox reads all the messages that wait for their time.
create index outbox_kind_try_at_idx on outbox (kind, try_at) where processed_at is null;

create table inbox (
  receiver    text not null,
  message_id  uuid not null,
  received_at timestamptz not null default now(),
  primary key (receiver, message_id)
);
```

A use case, and a receiver in another app:

```ts
await uow.run(async () => {
  await orders.save(order);
  await outbox.add({ kind: "event", name: "order-placed", subject: order.id, data: { orderId: order.id } });
});

inbox.subscribe(
  { kind: "event", receiver: "reserve-goods", types: ["api.order-placed"] },
  async (message) => reserveGoods.execute(message.subject), // its own uow.run() joins the inbox's transaction
);
```

With organizations it is `uow.runFor(organizationId, …)` in both, and the handler passes on `message.organizationid`.

The root module of a NestJS app connects them once:

```ts
MessagingModule.forRoot({
  app: "api",
  database: UnitOfWork, // provided by the app's database module, which is @Global()
  jobs: new BullmqBroker({ url: config.memoryStoreUrl, app: "api", onError }),
  events: new RabbitmqBroker({ url: config.brokerUrl, app: "api", onError }),
  watch: RunningJobs, // from src/shared/running/ (PROD-HEAVY-02)
});
```

Its loop calls `publishNext()` for each kind: again at once when there was something, and otherwise after half a second. `main.ts` needs `protectApp(app)` ([PROD-STOP](../../rules/production/stopping.md)), or nothing is finished at a stop. With MongoDB, `outbox` and `inbox` are collections, and both writes are in one transaction
(DATA-MONGO).

## ASYNC-TEST-01 Tests

- **ASYNC-TEST-01a** Tests of use cases look into the outbox: the right message is there, and none after a failure.
- **ASYNC-TEST-01b** Every receiver has a test that gives it the same message twice.
- **ASYNC-TEST-01c** One integration test per app runs against the real server in a container: a message goes out and arrives.

*Checked (2026-12-25) with NestJS 12 and Postgres 17, with MikroORM and with Drizzle, and row-level security: a use case inside the receiver, an error after it, the same message twice, a message that nobody takes in
front of others, a broker that is down, and 200 messages of two organizations with two senders. With RabbitMQ 4.4: a job without a queue next to events, and an event type that isn't wanted any more.*
