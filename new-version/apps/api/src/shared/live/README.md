# Live connection

Socket.IO at `/v1/live` ([ADR 0004](../../../../../docs/adr/0004-live-connection-with-socket-io.md)). Clients hear at once what happens, and send small things, such as that they are typing. What goes over it is in `contracts/asyncapi.yaml`. Nothing is kept here: whoever was away asks the HTTP API for what they missed.

How a feature sends and receives: [new-feature.md](../../../docs/new-feature.md#a-live-message).

## From the ticket to the end

```mermaid
sequenceDiagram
  participant c as Client
  participant a as api
  participant r as redis-store
  participant l as A copy with the connection
  c->>a: POST /v1/live-tickets, with the login
  a->>r: the ticket's hash, for one minute
  a-->>c: url, ticket
  c->>l: connects, ticket in auth.ticket
  l->>r: takes the ticket: nobody can use it again
  l->>l: origin, login, membership, organization
  l->>r: notes the connection, if there is a place
  l-->>c: READY
  Note over a,l: Any copy, also the worker
  a->>r: a message for an organization, people or a conversation
  r->>l: every copy reads it
  l-->>c: the message
  l-->>c: ENDED with a reason, and closes
```

## Folders

| Folder         | What it does                                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------ |
| `tickets/`     | Gives tickets, and takes each of them once                                                       |
| `server/`      | Socket.IO itself, who is let in, the clock, and what the events of the areas lead to             |
| `connections/` | The connections of this copy, the register of all copies in Redis, the check, the limits of size |
| `messages/`    | Which messages clients may send: permission, limit, form, handler                                |
| `relay/`       | The one way from every process to every copy                                                     |

## Rules

1. **One organization.** Every room begins with the ID of the organization, also the one of a person. So a wrong ID finds an empty room, and never somebody else's.
2. **No super admin** gets a ticket, also one who is a member (ADR 0006).
3. **Who may stay** is asked when a connection opens, every minute for all of them in one query, and at once after an event ([live-events.ts](live-events.ts)) or a change of a login (`LoginChanges`). An event never decides: every copy asks the database. Only whether an organization is suspended is asked for each organization, from the answer that Redis remembers.
4. **Sending comes after the transaction.** `LiveSender` throws inside one. It never fails otherwise.
5. **One message after the other** for each connection. A failure is the answer, and the connection stays.

## What a feature can use

| Name                         | For                                                                                                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LiveSender`                 | Telling people, a conversation, the organization, or one connection. A person, a connection or a login can be left out: that is the device that did it itself |
| `LiveMessages`, `LiveLimits` | Hearing what clients send, and counting the same over HTTP                                                                                                    |
| `LiveConversations`          | Who is in the room of a conversation                                                                                                                          |
| `LiveConnections.whenEnded`  | Hearing that a connection is gone. Not when the whole copy of the app died                                                                                    |
| `ConnectionRegister`         | Who is online (`presencesOf`), and whether one connection is still open on any copy (`isOpen`)                                                                |
| `ConnectionCheck.look`       | Whether a login still counts, for something that lasts as long as one, such as a place in a call. The same questions as the guards of a request               |

## Limits

| What                                                   | Limit                                      | Then                                          |
| ------------------------------------------------------ | ------------------------------------------ | --------------------------------------------- |
| Connections of a person                                | 10                                         | No ticket: `LIVE_CONNECTION_LIMIT_REACHED`    |
| Connections of an organization                         | `LIVE_CONNECTIONS_PER_ORGANIZATION` (2000) | The same                                      |
| Tickets of a person                                    | 60 in a minute                             | `RATE_LIMITED`                                |
| New connections from one address                       | The limit for one address, as over HTTP    | Refused before anything is read               |
| A connection without a ticket                          | 10 seconds                                 | Closed                                        |
| One message                                            | 1 MiB                                      | Closed without a word                         |
| Messages of a connection                               | 1000 in 10 seconds                         | `ENDED` with `TOO_MANY_MESSAGES`              |
| What a client sent and we haven't worked on            | 8 MiB                                      | The same                                      |
| What waits for a client that reads too slowly          | 1 MiB                                      | Closed without a word                         |
| A kind of message, for a person over all their devices | What its feature says                      | The answer has `RATE_LIMITED`                 |
| A client that answers no sign of life                  | 20 seconds after one that is sent every 20 | Closed                                        |
| The copy has too much to do, or stops                  |                                            | New connections are refused with `OVERLOADED` |

Open connections don't count as open requests: over long polling every client always has one, and they would use up `OVERLOAD_OPEN_REQUESTS`. So the server answers before the counting does.

## Several copies

- All messages and orders go through one stream in Redis, `live:messages`, with the [adapter for Redis Streams](https://socket.io/docs/v4/redis-streams-adapter/) of Socket.IO. The one with Pub/Sub loses what is sent while a copy has no connection to Redis. This one goes on where it stopped, and gives every copy everything in the same order.
- The stream keeps at most about 5000 entries, and none for longer than about five minutes: the texts of messages are in it.
- A client with long polling must reach the same copy with each request. The gateway keeps it there with a cookie.
- A process that holds no connection, such as the worker, sends in the same way.

## When something fails

| What                    | Then                                                                                                                                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Redis is away           | Connections stay open. No tickets and no new connections (`OVERLOADED`), `/health/ready` is `503`. Afterwards the clients that missed something get `SERVER_STOPPING`, connect again and ask what it was |
| A copy of the app stops | `ENDED` with `SERVER_STOPPING`, then it closes. Its people stay online while their clients connect to another copy                                                                                       |
| A copy of the app dies  | The others find its connections a minute after their last sign of life                                                                                                                                   |
| The database is away    | Connections stay open, and are checked again a minute later                                                                                                                                              |
| A second step is asked  | `ENDED` with `SECOND_STEP_REQUIRED`, and no new connection until the login has one                                                                                                                       |
| A password changes      | The own device gets a new login, and `SERVER_STOPPING`: it connects again with it. All others get `SIGNED_OUT`                                                                                           |

## Data

In Redis, and nowhere else: tickets as a hash (a minute), which connections are open (at most two minutes after the last sign of life), and when people were seen last ([presence](../../contexts/chat/features/presence/README.md)).
