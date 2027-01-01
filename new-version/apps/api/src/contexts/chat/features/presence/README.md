# Presence

Who of an organization is online, and when the others were seen last.

## Responsibilities

- Answering it for up to 100 members (`GET /v1/presences`).
- Telling everybody in the organization when it changes (`PRESENCE_CHANGED`).

Not responsible for: the connections themselves and counting them ([shared/live](../../../../shared/live/README.md)).

## Public API

| Name                     | Kind    | Purpose                                        |
| ------------------------ | ------- | ---------------------------------------------- |
| `PresenceService.forget` | Service | For this area, when an organization is removed |

## Business rules

1. Somebody is online from their first live connection until the last one ends. When a connection is lost without a word, or a copy of the API dies, that is 60 seconds after the last sign of life.
2. `PRESENCE_CHANGED` comes only for the first and the last connection of a person, and only to their own organization.
3. When a copy of the API stops in order, its people stay online while they connect again. Whoever doesn't come back goes offline within a minute.
4. Who isn't a member is left out of the answer, without saying so.
5. `lastSeenAt` is missing while somebody is online, and when they never were.
6. In another organization, the same person is somebody else: whoever looks there doesn't see that they are online here.

## Data

In Redis (`live:online`, `live:seen:<organization>`), not in the database: it changes all the time. When that Redis loses its data, everybody is online again after the next sign of life, and when people were seen last is unknown until they come again.

Personal data: when somebody was seen last, to show it to their colleagues; kept until they leave the organization or it is removed.

## Dependencies

- `shared/live`: who is connected, and sending.
- The members of the login tables (`shared/authentication`).
