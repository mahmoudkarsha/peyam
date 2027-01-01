# Messages

One open conversation.

## Responsibilities

- History, sending with its states, quotes, editing, deleting
- Typing, poke, photos, files and video
- Saving and sharing a file, showing what a call was

Not responsible for:

- Recording and playing voice notes (`ui/voice_notes`, handed in through `ui/core`'s `VoiceScope`)
- Calling

## Public API

| Name         | Kind   | Purpose            |
| ------------ | ------ | ------------------ |
| `ChatScreen` | screen | Used by the router |

## Business rules

1. In a channel only admins write.
2. A message goes out once, in its order, also when it was written without a connection.
3. Links open only `http`, `https` and `mailto`.

## Data

Messages from `data/repositories/chat`; files from `data/repositories/media`.

Personal data: Texts and files of members. Kept encrypted on the phone, deleted at the logout, never logged (SEC-PII-02).

## Dependencies

`data/repositories/chat` and `media`.
