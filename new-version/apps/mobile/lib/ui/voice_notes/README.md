# Voice notes

Recording voice messages and listening to them.

## Responsibilities

- Hold or tap to record, lock, pause, listen before sending
- Waveform, position and speeds 1, 1.5 and 2

Not responsible for:

- Sending, which is the chat's queue

## Public API

| Name                         | Kind    | Purpose                                      |
| ---------------------------- | ------- | -------------------------------------------- |
| `VoiceComposer`, `VoiceNote` | widgets | Handed to `ui/messages` through `VoiceScope` |

## Business rules

1. Under 0.6 seconds nothing is sent; a recording stops at 10 minutes.
2. One note plays at a time.

## Data

Recordings in the app's cache until they are sent.

Personal data: The person's voice (SEC-PII-02).

## Dependencies

`data/repositories/voice`. The microphone is asked for at the first recording.
