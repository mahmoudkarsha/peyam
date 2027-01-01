# How a feature is built

For whoever adds a feature to the API, or changes one. The rules are in the guide: [hexagonal](../../../docs/guide/choices/architecture/hexagonal/index.md), [DDD](../../../docs/guide/choices/domain/ddd/index.md) and [NestJS](../../../docs/guide/choices/stack/nestjs.md). This page shows how they look here.

## Copy `notes`

[`test/support/example-area/`](../test/support/example-area/README.md) is an area that runs only in tests, and its feature `notes` is the one to copy. Read in this order:

1. `README.md`, then `domain/`: `note.ts`, its errors and events, `note.test.ts`.
2. `application/`: `ports/note.repository.ts`, `note.service.ts`.
3. `adapters/driven/persistence/`: ORM model, mapper, repository; then the migration.
4. `adapters/driving/`: `web/` (requests, response, controller), `events/` and `messaging/`; then `notes.module.ts` and `index.ts`.

A real one is [`authentication/registration`](../src/contexts/authentication/features/registration/README.md). One with an event for other areas is [`organizations/organization-standing`](../src/contexts/organizations/features/organization-standing/README.md). One with an event for other areas is [`organizations/settings`](../src/contexts/organizations/README.md).

## Before you start

```bash
pnpm install
pnpm --filter @newstarters/talk-authorization build
```

The contract is written first: [contracts/openapi.yaml](../../../contracts/openapi.yaml), with your endpoints in `contracts/paths/`. Then `scripts/generate.sh` makes the types from it.

[The tests of the contract](../test/integration/contract/built-operations.int.test.ts) fail until every operation of it works. They call each one with every kind of login and with IDs of another organization. [What they need from you](#the-test-of-the-contract) is below.

## Which file goes where

```
apps/api/
├── migrations/<time>-<what>.ts                  the tables
├── src/contexts/<area>/
│   ├── README.md                                 what the area does, and its glossary. Add your words and your feature
│   ├── index.ts                                  what other areas may use: facades and event types. Nothing else
│   ├── <area>.module.ts                          imports your feature's module
│   ├── shared/integration-events.ts              events for other areas
│   └── features/<feature>/
│       ├── README.md
│       ├── index.ts                              exports the module, and the facade if there is one
│       ├── <feature>.module.ts                   binds each port to its adapter
│       ├── domain/                               rules, errors, domain events. No Nest, no database
│       ├── application/<x>.service.ts            use cases
│       ├── application/ports/                    what the use cases need: abstract classes
│       ├── adapters/driving/web/                 controller, requests, responses
│       ├── adapters/driving/events/              listeners
│       ├── adapters/driving/messaging/           jobs
│       ├── adapters/driving/live/                messages of connected clients
│       ├── adapters/driven/persistence/          repository, row, mapper
│       └── adapters/driven/<system>/             other areas and outside systems
└── test/integration/<area>/<feature>.int.test.ts
```

Unit tests are next to the code: `note.test.ts`. No folder is called `utils`, `common`, `helpers`, `auth` or `security`.

## A use case

One public method is one use case, and one transaction: [note.service.ts](../test/support/example-area/features/notes/application/note.service.ts).

- Everything in the database happens in `uow.runFor(organizationId, …)`. It sets the organization, and PostgreSQL then shows only its rows. Without it, a query on a customer's table fails.
- `organizationId` comes from the caller (`@CurrentMember()`), never from the address or the body.
- No calls to other systems inside a transaction: read, close it, call, open a new one.
- What isn't found throws an error of the domain, such as [note.errors.ts](../test/support/example-area/features/notes/domain/note.errors.ts). Its code is in `contracts/errors.yaml`, and the answer follows by itself. More fields for the answer go in `extensions`.
- The domain never calls a service. It changes itself and records what happened: [note.ts](../test/support/example-area/features/notes/domain/note.ts).

## An endpoint

[note.controller.ts](../test/support/example-area/features/notes/adapters/driving/web/note.controller.ts). Every endpoint needs a login unless it says otherwise:

| Mark                      | Who may call it                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `@Needs("auditLog:read")` | Whoever has the permission. The names are in [`packages/authorization`](../../../packages/authorization/src/) |
| `@AnyUser()`              | Everybody who is logged in, also without an organization                                                      |
| `@Public()`               | Everybody                                                                                                     |
| `@AllowWhenSuspended()`   | Also the members of a suspended organization. Without it they get `403 ORGANIZATION_SUSPENDED`                |

`@CurrentMember()` gives the member, `@IdParam()` an ID, `@IdempotencyKey()` the header, and `PageRequest` the page of a list.

- The `Idempotency-Key` is any text with 1 to 255 characters: the column is `text`, never `uuid`, and unique together with `organization_id`.
- A limit of a feature throws a subclass of [`RateLimitedError`](../src/shared/errors/shared-errors.ts), with its own code and the seconds to wait. The answer gets its `Retry-After`.

## The test of the contract

`apps/api/test/integration/contract/` calls every operation of `contracts/openapi.yaml` that the API has. Whoever builds an area does this:

- Build each operation of it: `built-operations.int.test.ts` fails when one is missing, or when the API has a route that the contract doesn't have.
- Say in the description of the operation what it needs, in one of these sentences: "Needs `thing:action`", "Needs a login in an organization only" (every role), "Needs a login only", "Needs no login". From it follows who is let in: nobody, a session without an organization, each role, a super admin.
- When an address has a new ID in it, make such a thing in `other-organization.int.test.ts` (`thingsOf`). The owner of another organization has to get `404`, also when the body is empty: look for the thing before you look at the body, or give `call()` a body.
- Every operation is `x-internal: true`: nobody but our own apps calls the API.

## Rules of the login

The login library is used only in `shared/authentication`. A feature adds its rules there in its `onModuleInit`, with plain values:

| What                                            | How                                                                                                                                                     | Without the feature                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Whether an organization is suspended            | [`OrganizationStandings.findWith()`](../src/shared/authentication/organization-standings.ts), asked for every request: read it from a cache             | Not suspended                              |
| Who may sign up while that is switched off      | [`SignUps.letInWith()`](../src/shared/authentication/sign-ups.ts)                                                                                       | Nobody                                     |
| What happens after a sign-up                    | `SignUps.whenCreated()`. The account stays when it fails                                                                                                | Nothing                                    |
| A rule or a limit for an address of the library | [`LoginPaths.before()`](../src/shared/authentication/login-paths.ts): throw a `DomainError`, or send the browser elsewhere                              | Only the checks of `shared/authentication` |
| What follows when a login ends or changes       | [`LoginChanges.whenChanged()`](../src/shared/authentication/login-changes.ts): at once, after it is saved. Not for what an admin ends: that is an event | Nothing                                    |
| What follows from the library's answer          | `LoginPaths.after()`                                                                                                                                    | Nothing                                    |

An address of the library that is in neither [open-paths.ts](../src/shared/authentication/open-paths.ts) nor `closed-paths.ts` fails a test: decide there who may use it.

## A repository

One for each aggregate root. The port is an abstract class that speaks the language of the domain ([note.repository.ts](../test/support/example-area/features/notes/application/ports/note.repository.ts)), and the adapter knows the database ([db-note.repository.ts](../test/support/example-area/features/notes/adapters/driven/persistence/db-note.repository.ts)).

- Rows are turned into domain objects by a mapper. An ORM model never leaves `persistence/`.
- Save with `save(em)`, never `em.flush()`: it turns the errors of the database into ours, such as a conflict when somebody else saved first.
- Never write `where organization_id = …` as the only protection, and never leave out `runFor` because "it is only a read".

## Asking another area

Only an area with a lower level ([the levels](architecture.md#context-map)). The linter refuses the rest.

1. That area exports a facade from its `index.ts`: a class with the few methods that others need, which give plain values.
2. Your feature has a port in its own words, `application/ports/`.
3. The adapter in `adapters/driven/<area>/` calls the facade.
4. Your feature's module imports the other area's module, or Nest doesn't find the facade.

## An event

For an area above yours, and for everything that others must do after your change.

1. The domain records what happened: [note.events.ts](../test/support/example-area/features/notes/domain/note.events.ts).
2. The use case turns it into the event for others, in [shared/integration-events.ts](../test/support/example-area/shared/integration-events.ts). Only texts and numbers: it travels as JSON.
3. `events.publishReliably([…])` **inside** the transaction. It is saved with the change, and a worker tells it. `publish()` after the transaction is only for what may get lost.
4. The listener: [note-shared.listener.ts](../test/support/example-area/features/notes/adapters/driving/events/note-shared.listener.ts). All listeners of an event share one transaction, so a listener only writes a little or starts a job.

An event can arrive twice or late. The class name of an event is its address: it must be unique in the whole API, and stays.

## A live message

For what connected clients hear at once, and the small things that they send: [shared/live](../src/shared/live/README.md). `LiveModule` is there everywhere, without an import.

**Sending.** The use case calls [`LiveSender`](../src/shared/live/live-sender.ts) after its transaction, as [note-reading.service.ts](../test/support/example-area/features/notes/application/note-reading.service.ts) does. Inside one it throws.

```ts
await this.live.toConversation(organizationId, conversationId, {
  type: "MESSAGE_CHANGED",
  body: { message: toMessageResponse(message) },
});
```

- There is also `toPeople`, `toOrganization` and `toConnection`. `exceptUserId` leaves out who did it, and `exceptConnectionId` or `exceptSessionId` only the device. It reaches the clients of every copy, and it works in a job too.
- It never fails. What it tells must also be saved, and in the answer of an HTTP operation: a client that was away asks there.

**Who is in a conversation.** The feature that keeps the members says it for a new connection in its `onModuleInit`, with [`LiveConversations.findWith()`](../src/shared/live/live-conversations.ts), and calls `enter`, `leave` and `close` after each change.

**Receiving.** A driving adapter in `adapters/driving/live/` registers each type with its permission, its class with the rules, and its limit: [note-reading.handler.ts](../test/support/example-area/features/notes/adapters/driving/live/note-reading.handler.ts).

- Type, form and limit are those of `contracts/asyncapi.yaml`. When the same can be done over HTTP, both take from one limit: the controller calls [`LiveLimits.take()`](../src/shared/live/messages/live-limits.ts) with it.
- What the handler gives back is the answer next to `ok: true`. To refuse, it throws a `DomainError`, as a controller does.
- `connectionId` is for what belongs to one connection, such as a call. [`LiveConnections.whenEnded()`](../src/shared/live/connections/live-connections.ts) tells when it is gone, except when the whole copy died.

Tests connect with [`live-client.ts`](../test/support/live/live-client.ts), and [`second-copy.ts`](../test/support/live/second-copy.ts) starts another copy of the API.

## The audit log

Every change that an admin or a super admin may want to look up writes one entry, in the transaction of the change: [note.service.ts](../test/support/example-area/features/notes/application/note.service.ts).

```ts
await this.audit.record({
  action: "conversation.created",
  target: { type: "conversation", id },
  metadata: { title },
});
```

- [`AuditLog`](../src/shared/audit/audit-log.ts) is there everywhere, without an import of a module. Without an open transaction it throws.
- Inside `runFor` the entry belongs to that organization, and its admins see it. Inside `run` it belongs to the platform, and only super admins do.
- Who, from which address and in which console comes from the request. Give `actor` only where nobody is logged in: a job (`{ type: "SYSTEM", id: "<job>" }`), or a hook of the login library (the account of its session).
- `metadata` is what it is now, `before` what it was. Build them field by field: no secrets, keys, links, email addresses or content.

## A job

Start it with `outbox.add({ kind: "job", … })` inside the transaction, so that it exists only when the change does. `subject` is the ID of the thing. No secrets or content in `data`: a failed job stays in Redis until somebody retries or deletes it.

| Work                                    | How                                                                                                                                                                                                                    |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Takes seconds                           | `jobs.receive(name, …)`, like [count-readers.consumer.ts](../test/support/example-area/features/notes/adapters/driving/messaging/count-readers.consumer.ts). It is one transaction, and a second delivery does nothing |
| Waits for others, such as a slow server | `jobs.receiveLong(name, …)`. No transaction is open. It opens short ones itself, and must notice itself that a job comes a second time, by the status of the row                                                       |
| At fixed times                          | `jobs.schedule({ name, pattern }, …)`, like [message-cleaner.ts](../src/shared/jobs/message-cleaner.ts)                                                                                                                |

A process with `RUNS_RECEIVERS=false` does no jobs: on a server only `api-worker` does them. Tests do them too, unless they say `startApp({ receives: false })`.

## Later, failed, and for every organization

- **A timer or a pause:** `outbox.add({ …, sendAt })`. The message is sent then or a little later, also after a restart. No delays of BullMQ. It can't be taken back, so the job looks whether there is still something to do (the wait is answered, the step began anew), and does nothing otherwise.
- **The failed jobs:** [`FailedJobs`](../src/shared/jobs/failed-jobs.ts) lists those of one queue, finds one and retries one, without their content. A queue is the job's name; all schedules share `schedules`. Permission and audit entry are the caller's.
- **A schedule over all organizations:** [`EachOrganization`](../src/shared/jobs/each-organization.ts)`.run(async (organizationId) => …)`, without an open transaction. One that throws is logged and the others go on; `false` stops.

## A list in another order

A list by its IDs uses `PageRequest`. For another order, such as by time or name, the query is a [`KeysetPageRequest`](../src/shared/http/page.ts):

- `pageOf(found, limit, (last) => cursorOf(last.createdAt, last.id))` makes the cursor. A column with a time in it is `timestamptz(3)`. For names longer than 100 characters, give the ID alone and look the name up.
- `const [at, id] = readCursor(cursor, ["time", "id"])` checks every value (`time`, `text`, `id`). Give them to the query as parameters only.

## Text that comes from outside

What a person or another server sends, and no request class checked, goes through [`storableText` or `storableJson`](../src/shared/storable-text/storable-text.ts) before it is saved. Nothing does that for you.

## A secret that a user stores

A value that somebody stores and the app needs again, such as the password of the mail server, is encrypted with [`SecretBox`](../src/shared/encryption/secret-box.ts): `seal(value, place)` before it is saved, `open(stored, place)` only in the call that needs it. The entity keeps the encrypted text.

- The column ends in `_ciphertext` and stands in [`ENCRYPTED_COLUMNS`](../src/shared/encryption/encrypted-columns.ts), or a new key never reaches it. A test compares the two.
- The place is the table, the column, the row's ID and the organization: a value that is copied into another row can't be opened there.

## A migration

SQL first, written by hand: [the example's](../test/support/example-area/migrations/). They run in the order of their names, so yours is later than the last one in `apps/api/migrations/`. Never change one that is committed.

- The schema of the area exists already, and the app's login may use what you put in it. Name it in the SQL: `create table chat.conversations`. The schemas of `chat` and `calls` aren't there yet: the first migration of each makes its own, like the one named `areas`.
- Names: [DATA-NAME](../../../docs/guide/rules/data/naming.md). Tables are plural, constraints are `<table>_<columns>_fkey`, `_key`, `_check`, `_idx`. A test checks them.
- Every table of a customer has `organization_id`, `enable` **and** `force row level security`, and a policy like the one in the example. A child table has it too, with a foreign key over both columns: `foreign key (organization_id, conversation_id) references chat.conversations (organization_id, id)`.
  For that the parent has `unique (organization_id, id)`.
- Every foreign key has an index that starts with its columns. Money, times and IDs: `bigint` or `numeric`, `timestamptz`, `uuid` (`randomUUIDv7()`).
- No foreign key into the schema of another area. Keep the ID, and delete by its event.
- A table that belongs to no organization is added to the list in [row-level-security.int.test.ts](../test/integration/database/row-level-security.int.test.ts), with the reason.

## Settings

A new variable goes in [env.schema.ts](../src/config/env.schema.ts), `.env.example`, both Compose files (`infra/docker/`, `infra/coolify/`) and the table in [the README](../README.md#configuration). `process.env` is read only in `src/config/`.

A limit that the people who run the product may want to change is no variable. It gets a name, a default and a range in [limits.ts](../src/shared/operator-settings/limits.ts), a property in the contract, and a text in the operations console. Read it with `OperatorLimits.of(name)` **each time** it is needed, never once at the start: it can
change at any moment. A unit test sets it with [`limitsOf`](../test/support/stored-limits.ts).

## Tests

| What                              | Where                                           | Example                                                                         |
| --------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------- |
| Rules of the domain               | `domain/*.test.ts`                              | [note.test.ts](../test/support/example-area/features/notes/domain/note.test.ts) |
| A use case with the real database | `test/integration/<area>/<feature>.int.test.ts` | [events.int.test.ts](../test/integration/events/events.int.test.ts)             |
| A job, also when it comes twice   | the same                                        | [jobs.int.test.ts](../test/integration/jobs/jobs.int.test.ts)                   |
| Names and row-level security      | nothing to do                                   | [names.int.test.ts](../test/integration/database/names.int.test.ts)             |

```ts
const test = await startApp();
const mia = await test.people.member("owner"); // logged in, in a new organization
const tom = await test.people.member("member", mia); // in the same one
const admin = await test.people.superAdmin();
await mia.get("/v1/audit-log-entries").expect(200);
```

- One `startApp()` for each file, and `await test.app.close()` in `afterAll`. A second one in the same file finds the connection to the jobs closed.
- Every feature proves that somebody from another organization gets `404`, and that a role without the permission gets `403`.
- Every test makes its own people and data. Nothing is cleaned up in between, and files run at the same time.
- PostgreSQL and Redis start by themselves, once for each run. They use the base images and the start scripts of `infra/docker/`.
- Limits that the linter and `guide check` hold: 50 lines for a function, 4 parameters (constructors too), 30 lines for a test, 400 for a test file. Coverage: 80 % of lines, 70 % of branches.

## Done when

```bash
pnpm --filter api lint
pnpm --filter api test
```

And the feature is in the README of its area, and its tables are in [the data model](architecture.md#data-model).

## A new area

`chat` and `calls` come next. Each one needs, once:

1. `src/contexts/<area>/` with its `README.md`, `index.ts` and module, and the module in [app.module.ts](../src/app.module.ts). The linter knows both names and their place in the order already ([oxlint.config.ts](../oxlint.config.ts)).
2. A migration that makes its schema, like the one whose name ends in `areas`.
3. An owner of its data, like [example-data-owner.ts](../test/support/example-area/example-data-owner.ts), which adds its tables to [`DataOwners`](../src/contexts/organizations/shared/data-owners.ts) when the app starts. What it stores is removed 30 days after an organization was deleted.
4. A row in each of its tables in [everything.ts](../test/support/organizations/everything.ts), or `everything.int.test.ts` fails.
