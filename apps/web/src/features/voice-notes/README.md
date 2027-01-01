# Voice notes

Recording and listening to voice messages, as in the old version.

## Responsibilities

- Hold the microphone to record, slide back to cancel, swipe up to go on without holding; or tap, or press Enter.
- Pause, review and delete before sending; at most 10 minutes.
- A player with the waveform to seek in (by finger or arrow keys) and the speeds 1, 1.5 and 2.

Not responsible for: uploading and sending (messages).

## Public API

| Name            | Purpose                                                     |
| --------------- | ----------------------------------------------------------- |
| `VoiceRecorder` | The microphone of the composer, and what it shows meanwhile |
| `VoicePlayer`   | One voice message                                           |

## Business rules

1. A hold under 0.6 seconds is dropped.
2. Starting one player pauses the others.

## Data

The speed, in `localStorage`.

Personal data: None.

## Dependencies

None.
