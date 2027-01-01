---
status: "accepted"
date: 2026-12-31
---

# The live connection stays Socket.IO

## Context and Problem Statement

Messages, receipts, "is typing", presence and the signals of calls go through a live connection in both directions. The guide describes such a connection with a plain WebSocket (API-LIVE), and doesn't mention Socket.IO, which Peyam uses in the API, the web app and the phone app.

## Considered Options

- Keep Socket.IO, and follow the rules of API-LIVE with it
- A plain WebSocket, and our own code for rooms, answers and connecting again

## Decision Outcome

Chosen option: "Keep Socket.IO, and follow the rules of API-LIVE with it", because it has what a chat needs and what we would build again: rooms over several copies of the API (through Redis), an answer to each message, connecting again by itself, and a way through networks that block WebSockets.

| Rule                      | With Socket.IO                                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API-LIVE-01, a ticket     | `POST /v1/live-tickets` gives a ticket for one connection and one minute. The client sends it in `auth`, never in the address. A client that connects again asks for a new one |
| API-LIVE-01b, the website | `Origin` is compared before the connection is accepted                                                                                                                         |
| API-LIVE-02, the contract | `contracts/asyncapi.yaml`. The name of the event is the `type` in `UPPER_SNAKE`, so it isn't repeated in the message. Every message that comes in is validated                 |
| API-LIVE-03, limits       | Per kind of message and person, connections per person and organization, 1 MiB per message, the rights again every minute                                                      |
| API-LIVE-04, the end      | The server says `ENDED` with a reason before it closes                                                                                                                         |

### Consequences

- Good, because what works today keeps working, also in networks that allow only normal requests
- Bad, because the way over normal requests needs the same copy of the API each time: Caddy keeps a visitor at one copy with a cookie
- Bad, because a client needs the library of Socket.IO

### Confirmation

Integration tests with two copies of the API, and one for each row of the table.
