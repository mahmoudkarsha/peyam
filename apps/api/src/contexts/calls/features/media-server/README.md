# Media server

What we say to LiveKit and its recorder Egress, and what they say to us ([ADR 0005](../../../../../../../docs/adr/0005-calls-with-livekit-and-coturn.md), [ADR 0009](../../../../../../../docs/adr/0009-calls-have-ports-of-their-own.md)).

## Responsibilities

- Making and closing rooms, and sending somebody out of one.
- The token with which one person gets into one room.
- Starting, stopping and asking the recorder.
- Checking and reading the events that LiveKit sends.

Not responsible for: who may be in a call (`calls`), and what becomes of a recording (`recordings`).

## Public API

| Name          | Kind | Purpose                                    |
| ------------- | ---- | ------------------------------------------ |
| `MediaRooms`  | Port | Rooms, people in them, and tokens          |
| `Recorder`    | Port | One recording, by the name that it gave it |
| `MediaEvents` | Port | An event whose signature is right          |
| `placeOfRoom` | Rule | Which call of which organization a room is |

## Business rules

1. It is on when `LIVEKIT_PUBLIC_URL` is set. The recorder needs `RECORDING_ENABLED` too.
2. Only we make rooms: with a token alone, LiveKit lets nobody into a room that isn't there.
3. A token is for one person, one room and 10 minutes. It allows listening, the microphone, and camera and screen when the organization does. No messages, and no change of the name.
4. LiveKit knows people by the ID of their account only.
5. A recording goes to a place that begins with `recordings/`, as one MP4. No second file about it, and no key of the storage in what we send: Egress has its own.
6. The signature of an event covers its body exactly as it came.
7. A recorder that was killed stays "active" in LiveKit's list for ever. While a call goes on, one that isn't in the room with the people has failed.
8. What goes wrong is logged with the status only. LiveKit's own words can name a room or a file.

## Data

None of its own.

Personal data: None. LiveKit gets the ID of an account, and only while the call goes on.

## Dependencies

- LiveKit 1.14 and Egress, with `livekit-server-sdk`. Nobody waits longer than 5 seconds for an answer, and 15 for the start of a recording.
