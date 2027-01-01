# Streams and Live Connections

Part of [API and Contracts](index.md).

## How it works

A normal answer comes when everything is done. Sometimes that is too late: a text that an AI model writes for 30 seconds, the progress of an import, a new message in a list. Then the
server sends the answer **in pieces**, over a connection that stays open.

| Way | Who sends | For |
|---|---|---|
| Ask again every few seconds | | Something that changes seldom. The simplest, and often enough |
| **Stream of events** (Server-Sent Events) | Only the server | Text that is being written, progress, news |
| **Live connection** (WebSocket) | Both, at any time | Voice, a drawing board, a game |

A stream is a normal HTTP answer that takes long. The login, the error format, the logs and Caddy work as always. A WebSocket begins as an HTTP request and then becomes something else: from
there on, everything that HTTP gives for free has to be built. So the order in the table is the order of choice.

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as API
  B->>A: POST /v1/reports
  A-->>B: 201, the report's ID
  B->>A: GET /v1/reports/{id}/events
  A-->>B: 1 STARTED
  A-->>B: 2 PROGRESS
  Note over B,A: The connection is lost
  B->>A: the same, Last-Event-ID: 2
  A-->>B: 3 PROGRESS
  A-->>B: COMPLETED
```

Connections **do** get lost: a phone changes from Wi-Fi to mobile, a laptop sleeps, a deploy replaces the app. A stream is well built when nobody notices.

## API-STR-01 The simplest way that works

- **API-STR-01a** Only the server sends: a stream of events. A WebSocket only when the client also sends all the time.
- **API-STR-01b** A stream is never the only way to a result. The finished thing can be read with a normal `GET`.

## API-STR-02 Start with POST, listen with GET

- **API-STR-02a** Work that takes long is started with a `POST`, which answers at once with the ID. `GET /v1/reports/{reportId}/events` then streams it. A browser can repeat a `GET` by itself, and a second
  window can listen too. The work goes on when nobody listens.
- **API-STR-02b** For that, the events are kept until some time after the end, such as in a Valkey stream that expires after an hour. Each has an `id`, and the server goes on after the `Last-Event-ID` it gets.
- **API-STR-02c** A `POST` MAY answer with the stream itself (`Accept: text/event-stream`) when the work is shorter than a minute and may be thrown away: when the connection is lost, the work is
  cancelled, and the user starts it again. The endpoint's description says so.

## API-STR-03 What the events look like

```text
id: 7
data: {"type":"TEXT_DELTA","text":"Hello"}
```

- **API-STR-03a** `data` is one JSON object with a `type` in `UPPER_SNAKE`. The `event:` line isn't used: browsers would hide such events from a listener that doesn't know the name.
- **API-STR-03b** A stream with an end has exactly one last event: `COMPLETED`, or `FAILED` with `problem`, the same Problem Details as in every error answer (DES-ERR-05). One that ends without it was cut off, and the client
  connects again.
- **API-STR-03c** An error **before** the first event is a normal error answer with its status, such as `404`. So the login, the permission and the input are checked before anything is sent. When the first event takes longer than 15 seconds, the stream is opened without it.
- **API-STR-03d** Clients ignore types they don't know, so new ones can be added (API-VER-02).
- **API-STR-03e** The spec describes the event as a named schema under `text/event-stream`: `oneOf` with `type` as the `discriminator`.

## API-STR-04 The server looks after the connection

- **API-STR-04a** It sends a comment (`:`) every 15 seconds, or something on the way closes the silent connection.
- **API-STR-04b** When the listener leaves, the work for them ends too. Nobody pays an AI model for a text that no one reads.
- **API-STR-04c** It waits for a slow listener, and doesn't collect events in its memory.
- **API-STR-04d** A stream without an end closes when the app is asked to stop ([PROD-STOP-01d](../production/stopping.md)), and after 30 minutes. The browser connects again, and the login is checked again.

NestJS: [send-events.ts](templates/nestjs/streaming/send-events.ts) does all of this. Copy it to `src/shared/streaming/`.

```ts
@Get(":reportId/events")
events(@CurrentUser() user: CurrentUser, @Param("reportId") id: string, @LastEventId() last: string | undefined, @Res() response: Response): Promise<void> {
  return sendEvents(response, (signal) => this.reports.follow(user, id, last, signal), { describeFailure });
}
```

`follow` is an `async *` function that checks the rules before its first `yield`. `describeFailure` belongs to the global error handler: it logs an error and makes the same Problem Details
as for any other answer. `@LastEventId()` is a small parameter decorator that refuses an ID of more than 100 characters, because it comes from outside. A stream without an end also gets
`stopping: this.stopSignal.signal`, from the injected `StopSignal`.

## API-STR-05 The browser's side

- **API-STR-05a** `EventSource` for a `GET` with the login cookie: it connects again by itself, with the last ID. After `COMPLETED` or `FAILED` the app closes it, or it starts from the beginning.
- **API-STR-05b** `fetch` for everything else, because `EventSource` can't send headers. The code that reads the lines is written once.
- **API-STR-05c** While there is no connection, the page says so. After connecting again without the kept events, it first reads the state with a normal `GET`.

## API-LIVE-01 A live connection starts with a ticket

A browser can't send a header when it opens a WebSocket, and a login in the address would end up in logs (AUTHN-05b).

1. `POST /v1/voice-sessions`, a normal request with login and permission, answers `201` with `url`, `ticket` and `expiresAt`.
2. The client opens `url`, with the ticket as a subprotocol: `new WebSocket(url, ["shop.v1", "ticket.<ticket>"])`. The server answers with `shop.v1`.

- **API-LIVE-01a** The ticket is random, belongs to one session, and works **once** and for one minute. The server stores only its hash.
- **API-LIVE-01b** The server compares the `Origin` with what the ticket allows. Browsers don't protect WebSockets from other websites as they do with requests. An app that isn't a browser sends no `Origin`.

  | Who asked for the ticket | Allowed `Origin` |
  |---|---|
  | A person with a login | Our web apps |
  | A customer's backend with an API key, for its own web page | The websites it named with the request. Without any, every website: only the customer knows theirs |

- **API-LIVE-01c** It is refused before the connection is accepted, with an HTTP status.

## API-LIVE-02 Messages have a contract too

- **API-LIVE-02a** Messages are JSON with a `type`, as in API-STR-03. Sound and pictures are binary messages.
- **API-LIVE-02b** OpenAPI can't describe them. They are in `contracts/asyncapi.yaml`, in the [AsyncAPI](https://www.asyncapi.com/docs/reference) format, with both directions. The code validates every message that comes in.
- **API-LIVE-02c** Before it closes, the server sends `ENDED` with a `reason` from the contract. The close codes are only `1000` (done), `1001` (the app stops), `1008` (not allowed) and `1009` (a message that is too large, for which libraries such as `ws` close by themselves).

## API-LIVE-03 Limits

Nothing limits a WebSocket by itself: Caddy, the rate limit and the overload protection see one request.

| What | Limit |
|---|---|
| Size of a message | 1 MiB, or what the content needs |
| Messages per second | Set for each kind |
| Open connections of a user and of an organization | Set, and counted when the ticket is made |
| How long | A maximum in the contract |
| Silence | A ping every 30 seconds. Without an answer it is closed |
| A listener that is too slow | Closed when more than 1 MiB waits for it |
| Rights that were taken away | Checked again every minute |

## API-LIVE-04 Expect the end

The client connects again with a new ticket, after 1, 2, 4 … up to 30 seconds. A deploy closes every live connection, and so does a new configuration of Caddy.

## Checked with

(2026-12-25) `send-events.ts` with NestJS 12.7 and Express: an error before and in the middle of a stream, connecting again after event 4, a caller who leaves, a listener who doesn't read (5 of 5,000 events were made), and
stopping with an endless stream (closed at once) and one with 3 seconds left (finished). A caller who left before the first event, a source that is silent for a while, the longest time, and a listener who
never takes the end, in a second project. Caddy 2.11.9 passed events on at once, also compressed, and kept streams during a new configuration, but closed the
WebSocket with `1001`. Subprotocol ticket, `Origin`, and `1009` for a message over `maxPayload` with `ws` 8.23. **Not tried**: Fastify, Spring Boot, FastAPI, events kept in Valkey, and an `asyncapi.yaml`.
