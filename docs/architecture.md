# Talk architecture

The parts of the system, and how they talk to each other. What is inside an app is in its own `docs/architecture.md`.

So far there is the API with the login, organizations, customers and what super admins do. Chat, calls, the web app, the operations console and the phone app come next ([the plan](migration/plan.md)).

## Context

```mermaid
C4Context
  title Talk and who uses it
  Person(member, "Member", "Belongs to an organization")
  Person(admin, "Super admin", "Runs the platform")
  System(talk, "Newstarters Talk", "Chat, voice and video calls for organizations")
  System_Ext(mail, "Mail server", "SMTP")
  Rel(member, talk, "Uses", "HTTPS")
  Rel(admin, talk, "Uses", "HTTPS")
  Rel(talk, mail, "Sends emails", "SMTP")
```

## Containers

```mermaid
C4Container
  title Talk: what runs
  Person(user, "Member or super admin")
  Container_Boundary(talk, "Newstarters Talk") {
    Container(caddy, "caddy", "Caddy", "The only way in")
    Container(api, "api", "NestJS", "Answers requests")
    Container(worker, "api-worker", "The image of api", "Does the jobs")
    ContainerDb(postgres, "postgres", "PostgreSQL", "All data")
    ContainerDb(store, "redis-store", "Redis", "Jobs and counters")
    ContainerDb(cache, "redis-cache", "Redis", "What may be lost")
    ContainerDb(files, "seaweedfs", "S3", "Files")
    Container(virus, "clamav", "ClamAV", "Checks files")
    Container(media, "livekit", "LiveKit", "Switch: group calls")
    Container(recorder, "egress", "LiveKit Egress", "Switch: records calls")
    Container(relay, "coturn", "coturn", "Switch: relay for calls between two")
  }
  Rel(user, caddy, "Uses", "HTTPS")
  Rel(user, media, "Sends and gets media", "UDP 7882, TCP 7881")
  Rel(user, relay, "Sends and gets media", "UDP, TCP 3478")
  Rel(caddy, media, "Passes joining a call to", "WebSocket")
  Rel(api, media, "Makes rooms, starts recordings", "HTTP")
  Rel(media, api, "Says what happened", "HTTP, signed")
  Rel(media, recorder, "Starts it, through livekit-redis", "RESP")
  Rel(recorder, files, "Writes recordings", "S3")
  Rel(caddy, api, "Passes requests to", "HTTP")
  Rel(api, postgres, "Reads and writes", "SQL")
  Rel(api, store, "Starts jobs, counts", "RESP")
  Rel(api, cache, "Remembers", "RESP")
  Rel(worker, store, "Takes jobs from", "RESP")
  Rel(worker, postgres, "Reads and writes", "SQL")
  Rel(api, files, "Writes and reads files, signs links to them", "S3")
```

The image of `api` can run in a third role too, `api-realtime`: it answers live connections, so that a release of the rest doesn't end them. It is the same process with `RUNS_RECEIVERS=false`, and the gateway leads only live connections to it ([ADR 0004](adr/0004-live-connection-with-socket-io.md)).

## Key flows

### A change that starts other work

What has to happen after a change is saved together with it, so it can't get lost (ASYNC-MSG-03).

```mermaid
sequenceDiagram
  actor member as Member
  participant api
  participant postgres
  participant store as redis-store
  participant worker as api-worker
  member->>api: change something
  api->>postgres: the change and a message, in one transaction
  api-->>member: done
  api->>postgres: which messages wait?
  api->>store: the message, as a job
  api->>postgres: it was sent
  worker->>store: next job?
  worker->>postgres: the work, and the note that this message is done
```

### Logging in

```mermaid
sequenceDiagram
  actor person as Person
  participant app as web or phone
  participant api
  participant postgres
  person->>app: address and password
  app->>api: POST /api/auth/sign-in/email
  api->>postgres: is the login on? Who is it?
  alt a second factor is on
    api-->>app: a code is needed
    app->>api: POST /api/auth/two-factor/verify-totp
  end
  api->>postgres: a new session, for 30 days
  api-->>app: a cookie that scripts can't read, and set-auth-token for phones
  app->>api: POST /api/auth/organization/set-active
  api->>postgres: the organization of this session
```

## Decisions

- [The new version has a new contract and a new database](adr/0001-new-contract-and-database.md)
- [The API is hexagonal, with DDD](adr/0002-hexagonal-ddd-api.md)
- [Redis for jobs, limits, presence and live connections](adr/0003-redis.md)
- [The live connection stays Socket.IO](adr/0004-live-connection-with-socket-io.md)
- [Calls go through LiveKit and coturn, and each can be switched off](adr/0005-calls-with-livekit-and-coturn.md)
- [Recordings belong to the organization, and the platform can't reach them](adr/0006-recordings-belong-to-the-organization.md)
- [The tests run on the developer's computer, and Jenkins only builds the images](adr/0007-tests-on-the-developers-computer.md)
- [The mail server and the limits are set in the operations console, not on the server](adr/0008-the-mail-server-is-set-in-the-console.md)
- [The media server and the relay have open ports of their own, and recording has its own key](adr/0009-calls-have-ports-of-their-own.md)
- [Plans are made in the operations console, not in a file of the code](adr/0010-plans-are-made-in-the-console.md)
- [More licenses are allowed](adr/0011-more-allowed-licenses.md)
- [The product is called Talk, and its database keeps the name Peyam](adr/0012-talk-with-the-database-of-peyam.md)
