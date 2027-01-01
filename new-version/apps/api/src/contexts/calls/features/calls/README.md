# Calls

A call from the first press on the button to the message that stays of it.

## Responsibilities

- Whether a call may start, and which way it goes.
- Ringing, answering, joining, rejecting, leaving, sharing a screen.
- Muting and removing others, and ending a call for everybody.
- Carrying the signals of a direct call between its two connections.
- Taking over what the media server says, and noticing what it didn't.
- Who may no longer be in a call is out of it.

Not responsible for: rooms and tokens (`media-server`), recordings (`recordings`), notifications (`CallAlerts` in [neighbours](../neighbours/README.md)), the message itself (`chat`).

## Public API

None.

## Business rules

The checks at the start, and every code, are in [contract-rules.md](../../../../../../../docs/migration/contract-rules.md). What the code adds:

1. **One row decides.** Every change locks the row of the call, and is told after it is saved. So two copies of the app agree, and a call outlives a copy that stops.
2. **One call for a person** is a rule of the database (`call_participants_user_id_key`), over all organizations. Somebody who is in a call of another organization still hears it ring here, because this organization mustn't know of that one. Answering is then refused with `CALL_ALREADY_JOINED`.
3. **Nobody is called before the call can be held.** The row comes first and is `PREPARED`: nobody sees it, but it keeps others from starting one there. Then come room and recorder, or the offer of a direct call, and then it rings. What isn't ready after 60 seconds (15 for an offer) is dropped, without a message.
4. **The clock is in the database**, as jobs that are saved with the call: 45 seconds of ringing, 4 hours at most.
5. **A call never goes on for ever.** Once a minute a job looks: are both connections of a direct call open? Who is really in the room? Is everybody still in the conversation, in the organization, and logged in? An hourly one looks at every call in case that job got lost, and deletes what is over for a day.
6. When the media server doesn't answer, the call goes on: people may well be talking.
7. Somebody who was removed has a token for some minutes more. When they connect with it, they are sent out again.
8. The media server says who is there. An event about an older connection of somebody doesn't count, and the same event counts once.
9. Who is in a call is told once a second at most.
10. A direct call ends with either of its two live connections. A call through the media server goes on without them, but when one ends, somebody asks whether its person still has the login with which they joined. So who signs out is out of the call at once.
11. Offer, answer and candidates have addresses of people in them. They are in Redis for as long as it can ring, never in the database, and never in a log.
12. Muting, removing and ending for everybody are in the organization's audit log: `call.participant-muted`, `call.participant-removed` and `call.ended`, about the conversation and without the ID of the call. A call that ends by itself isn't. A mute is written down when the media server has done it: not when it failed, and not when it was off already. Somebody who isn't connected there can't be muted (`CALL_PARTICIPANT_NOT_FOUND`). A muted screen is no longer shared, also when the app of that person never ends it. When somebody else shows theirs by then, that one stays.

## Data

`calls.calls`, `calls.call_participants` and `calls.media_server_events`. In Redis (`redis-store`): `calls:*`.

Personal data: who called whom and when; deleted a day after the call. The message of the call stays in its conversation.

## Dependencies

- `media-server`, `recordings`, `neighbours`.
- `shared/live`: what apps send, and when a connection is gone. The limits of the messages are in [call-limits.ts](application/call-limits.ts), also for what goes over HTTP.
- `shared/audit`: what somebody did to others in a call.
- Events: `ConversationLeft`, `ConversationDeleted` of `chat`; `MemberLeft`, `OrganizationSuspended`, `OrganizationDeleted` of `organizations`; `SessionsEnded`, `AccountBlocked` of `authentication`.
