# api architecture

**Architecture:** `hexagonal` · **Domain:** `ddd`. Same values as `project.yml`.

## Components

```mermaid
C4Component
  title api: components
  Container(apps, "Web and phone apps", "React, Flutter")
  Container_Boundary(api, "api") {
    Component(areas, "contexts", "Areas", "The product. Each has features, and each feature is a hexagon")
    Component(login, "shared/authentication, authorization", "Guards", "Who is it, and may they?")
    Component(uow, "shared/database", "Unit of work", "One transaction, for one organization")
    Component(jobs, "shared/messaging, jobs, events", "Outbox, inbox", "Events and jobs that don't get lost")
    Component(audit, "shared/audit", "Audit log", "Who changed what, saved with the change")
    Component(live, "shared/live", "Live connections", "Socket.IO: tickets, rooms, who may stay")
    Component(mail, "shared/email", "Emails", "In the language of who gets them")
  }
  ContainerDb(postgres, "postgres", "PostgreSQL")
  ContainerDb(store, "redis-store", "Redis")
  System_Ext(server, "Mail server", "SMTP")
  System_Ext(push, "Push services", "Of browsers, and Firebase")
  Rel(apps, login, "Calls, with a cookie or a token", "HTTPS")
  Rel(login, areas, "Lets in", "call")
  Rel(areas, uow, "Reads and writes in", "call")
  Rel(areas, jobs, "Announces, starts jobs", "call")
  Rel(areas, audit, "Records changes in", "call")
  Rel(apps, live, "Is connected to", "WebSocket, or long polling")
  Rel(areas, live, "Tells clients something, takes their messages", "call")
  Rel(live, store, "Reaches the other copies, knows who is online", "RESP")
  Rel(areas, mail, "Writes emails with", "call")
  Rel(uow, postgres, "Uses", "SQL")
  Rel(jobs, postgres, "Keeps waiting messages", "SQL")
  Rel(jobs, store, "Sends and takes jobs", "RESP")
  Rel(mail, server, "Sends", "SMTP")
  Rel(areas, push, "Sends notifications to", "HTTPS")
```

One image has three roles, which differ only in their settings: `api` answers requests, `api-realtime` is the same for [live connections](../src/shared/live/README.md), and `api-worker` does jobs and schedules (`RUNS_RECEIVERS`). Each of them can hold live connections, and the gateway decides who gets them: everything under `/v1/live`, always the same copy for one client. So a release of `api` ends no connection. Each of them sends what waits in the outbox, at once or at the time that a message names.

A request passes four guards: too many requests from one address, who is it, may they, and may their organization. The second one also refuses when a super admin switched the login off ([OPS-SWITCH](../../../docs/guide/choices/operations-console/index.md)). The last one refuses a suspended or deleted organization. The third one also refuses who still needs a second step (`SECOND_STEP_REQUIRED`), and the last one everything that changes something when the plan has ended (`SUBSCRIPTION_ENDED`), except what stands in [read-only.ts](../src/shared/authorization/read-only.ts). So a new endpoint is refused until somebody adds it there. Live messages go through the same check.

The addresses of the login library (`/api/auth/…`) pass no guard of Nest. `shared/authentication` asks the same questions there. Only the addresses in `open-paths.ts` answer, and all others are `404`: also those that a new version of the library adds. A browser gets a cookie, and a phone sends the token of the header `set-auth-token` as `Authorization: Bearer …`. A session ends 30 days after its last use. A new password by email ends all of them.

A super admin has no permission on conversations, messages, files or recordings, and no way to log in as somebody else ([ADR 0006](../../../docs/adr/0006-recordings-belong-to-the-organization.md)).

## Data model

These tables are in the schema `public`, because the login and every area need them. The tables of an area are in the schema with its name. Every table with `organization_id` shows only the rows of the organization that is working (row-level security), except those that are read before the organization is known: `members`, `invitations`, `outbox` and `organizations.deletions`.

```mermaid
erDiagram
  customers ||--o{ organizations : has
  customers ||--|| subscriptions : has
  plans ||--o{ subscriptions : "counts for"
  customers ||--o{ payments : paid
  plans ||--o{ payments : "was paid for with"
  users |o--o{ customers : owns
  organizations ||--o{ members : has
  organizations ||--o{ invitations : sends
  organizations |o--o{ sessions : "is active in"
  users ||--o{ members : "is in"
  users ||--o{ sessions : "is logged in with"
  users ||--o{ accounts : "has a password in"
  users ||--o| two_factors : "confirms with"
  users ||--o{ invitations : invites
  conversations ||--o{ conversation_members : "has in it"
  conversations ||--o{ messages : has
  users ||--o| vouched_accounts : "is vouched for in"
  organizations |o--o{ vouched_accounts : "vouches for"
  users |o--o{ account_invitations : sends
  customers {
    uuid id PK
    uuid owner_user_id FK
    integer max_organizations
    boolean login_enabled
    boolean registration_enabled
  }
  plans {
    uuid id PK
    text name UK
  }
  subscriptions {
    uuid id PK
    uuid customer_id UK
    uuid plan_id FK
    uuid next_plan_id FK
    timestamptz ends_at
  }
  payments {
    uuid id PK
    uuid customer_id
    uuid plan_id FK
    bigint paid_amount
    text paid_currency
  }
  organizations {
    uuid id PK
    uuid customer_id FK
    text slug UK
    timestamptz deleted_at
  }
  users {
    uuid id PK
    text email UK
    text role
    text locale
  }
  sessions {
    uuid id PK
    uuid user_id FK
    uuid active_organization_id FK
  }
  members {
    uuid id PK
    uuid organization_id FK
    uuid user_id FK
    text role
  }
  invitations {
    uuid id PK
    uuid organization_id FK
    uuid inviter_id FK
    text token_hash UK
  }
  accounts {
    uuid id PK
    uuid user_id FK
  }
  two_factors {
    uuid id PK
    uuid user_id FK
  }
  vouched_accounts {
    uuid id PK
    uuid user_id FK
    uuid vouched_by_id FK
  }
  account_invitations {
    uuid id PK
    uuid invited_by FK
    text token_hash UK
    text locale
  }
    conversations {
    uuid id PK
    uuid organization_id
    text direct_key UK
    int last_number
    xid8 change_xid
  }
  conversation_members {
    uuid id PK
    uuid conversation_id FK
    uuid user_id
    int joined_number
  }
  conversation_removals {
    uuid id PK
    uuid conversation_id
    uuid user_id
  }
  messages {
    uuid id PK
    uuid conversation_id FK
    int number UK
    uuid client_message_id UK
    uuid sender_user_id
  }
  platform_settings {
    boolean id PK
    boolean login_enabled
    boolean registration_enabled
  }
  platform_limits {
    uuid id PK
    text name UK
    jsonb value
  }
  mail_settings {
    uuid id PK
  }
  audit_log {
    uuid id PK
    uuid organization_id
    text actor_id
  }
  outbox {
    uuid id PK
    uuid organization_id
  }
  inbox {
    text receiver PK
    uuid message_id PK
  }
```

- `organizations.organization_standings` (at most one row for an organization) says whether it is suspended, and why.
- `organizations.deletions` holds which organizations were removed, and whether their data is gone: only IDs, times and the last error. It stays, as does the audit log.
- `authentication.vouched_accounts` (accounts whose address only somebody else says is right), `authentication.account_invitations` and `authentication.erasures` (which accounts were deleted on request: only the ID and the date) belong to no organization.
- A trigger on `members` refuses the change that would leave an organization without an owner, unless it is deleted.
- `invitations` is a table of the login library, but only [organization-invitations](../src/contexts/authentication/features/organization-invitations/README.md) writes it. The library's own addresses for it stay closed.
- `organizations.member_profiles` (one row for each membership: the handle, the text, the right to make groups) and `organizations.organization_settings` (at most one row for an organization) refer to nothing: they are removed with the membership, and with the organization.
- `organizations.contacts` (whom a member wants to have at hand) is removed with either of the two memberships. Only its person sees it.
- The tables of `calls`: `calls.calls` has `calls.call_participants`, and both are deleted a day after the call. `calls.media_server_events` holds for a day which events of the media server were worked on. `calls.recordings` (one row for each recorded call) and `calls.recording_accesses` (who played, downloaded or deleted one) refer to nothing, so the list stays when a recording is deleted. Only owners get to see either ([recordings](../src/contexts/calls/features/recordings/README.md)).
- Two unique indexes decide about calls: one call for a conversation, and one call for a person over all their organizations.
- A person is in the organizations of one customer only. That stands in no constraint, because `members` doesn't know the customer: every feature that makes a membership takes a lock on the person first ([customers](../src/contexts/organizations/features/customers/README.md)).
- `organizations.plans`, `subscriptions` and `payments` belong to customers, who are above the organizations, so they have no `organization_id` and no row-level security. `organizations.storage_usages` has one number for each organization, and is added up over all of a customer. [Subscriptions](../src/contexts/organizations/features/subscriptions/README.md) is the only feature that reads and writes them. No constraint ties a subscription or a payment to `customers`, because payments stay when the customer is erased.
- `sessions.second_step` says that the login was made with the code of the second step, `organizations.second_step_required` that the owner asks for it.
- `chat.conversations` holds the newest number, and `chat.messages` the messages, each with its number once in a conversation. `chat.conversation_members` says who is in it and from which number on, and `chat.conversation_removals` who isn't any more. Every one of these rows says which transaction changed it last, so that an app gets all that it missed ([changes](../src/contexts/chat/features/changes/README.md)).
- `platform_settings` (one row, with the switches; sign-up is off at first), `platform_limits` and `mail_settings` (at most one row) hold what super admins changed. Every process reads the last two every two seconds.

- `chat.files` has the uploaded files, and `chat.file_pictures` the three sizes of each photo. A message, a conversation and the profile of a member keep the ID of their file without a foreign key, because files are another feature or area: `unused_since_at` says since when nothing uses a file. `chat.content_removals` lists what is still to be deleted from the storage.
- `chat.storage_usages` (one row for an organization) is the sum of everything stored, and changes in the same transaction as each file. The files in it are counted again every night; the recordings are told by `calls`.

- `chat.push_registrations` has the browsers and phones that get notifications. They belong to a login and to no organization, so the table has no row-level security: every question names the person. There is no foreign key to `sessions`, which another area has: nothing is sent without that login ([notifications](../src/contexts/chat/features/notifications/README.md)).

### Who deletes what

A deleted organization is switched off at once (`organizations.deleted_at`), and removed with its data 30 days later ([data-deletion](../src/contexts/organizations/features/data-deletion/README.md)). `organizations` can't ask the areas after it, so each area adds itself to `DataOwners` when the app starts. Every minute, a job asks all owners to remove some of what is left, until nobody finds anything.

| Owner           | After a deletion                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| `organizations` | The profiles and contacts of the members, the settings, the standing, how much was stored            |
| `recordings`    | The recordings, each with its file                                                                   |
| `calls`         | The calls, and who opened a recording                                                                |
| `chat`          | The messages, who was in which conversation, the conversations; in Redis, when people were seen last |
| `chat.files`    | The files, their contents in the storage, the sum of both                                            |

A deleted customer works the same way, with all of its organizations. When the last one is removed, the customer goes with its subscription, and `authentication` erases the accounts of its people. Its payments stay without anybody's name but the customer's.

A new table with `organization_id` needs an owner, or a reason to stay: `everything.int.test.ts` fails without one.

## Context map

Five areas, in this order: `organizations`, `authentication`, `chat`, `calls`, `operations`.

An arrow means "asks". An area asks only the areas before it, through what their `index.ts` exports. The other way round it goes by an event: the earlier area announces, and whoever has data of it listens. The linter checks it ([oxlint.config.ts](../oxlint.config.ts)). `operations` may ask all of them, and none of them knows it.

```mermaid
flowchart BT
  authentication --> organizations
  chat --> authentication
  chat --> organizations
  calls --> chat
  calls --> authentication
  calls --> organizations
  operations -->|"may ask all"| authentication
  operations --> organizations
```

What an area exports is its published language: a class for questions, and the types of its events in `shared/integration-events.ts`.

Inside an area, a feature asks another one through its entry points: classes that its `index.ts` exports. When an earlier feature needs something from a later one, it says what it asks in a class of its own, and the later one answers when the app starts.

## Flows

### An event from one area to another

```mermaid
sequenceDiagram
  participant a as An area
  participant db as postgres
  participant q as redis-store
  participant w as worker
  participant b as Areas after it
  a->>db: the change and its event, in one transaction
  a->>db: which events wait?
  a->>q: the event, as a job
  q->>w: next job
  w->>b: the event, to every listener
  b->>db: what all of them change, and "done", in one transaction
```

### A notification about a message

```mermaid
sequenceDiagram
  participant w as worker
  participant db as postgres
  participant r as redis-store
  participant p as Push services
  w->>db: MessageSent: plan a job with the ID of the message
  w->>db: the job: who may read it and hasn't yet?
  w->>r: who of them is connected?
  w->>db: which of their browsers and phones have a login that counts now?
  w->>p: one for each, in the language of the person
  p-->>w: taken, gone, or not now
  w->>db: forget those that are gone, plan another try for the others
```
