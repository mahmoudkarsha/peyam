# Calls

Voice and video calls between two people and in groups.

## Responsibilities

- The screen of the own call above every other screen, and the bar when it is minimised
- The buttons to call and to join in a conversation
- The list of calls that go on and that were

## Public API

| Name          | Kind   | Purpose                                                 |
| ------------- | ------ | ------------------------------------------------------- |
| `CallsScreen` | screen | A part of the bar                                       |
| `CallOverlay` | widget | Around the app: the call above it                       |
| `CallButtons` | widget | Voice and video in the bar of a conversation            |
| `CallBanner`  | widget | The way into a call that goes on in a conversation      |

## Business rules

1. A recorded call says so before the person joins and for as long as it runs, also when it is minimised.
   Only the owners of the organization can reach a recording (ADR 0006).
2. Joining a recorded call sends nothing before the person agreed.
3. Who started a call, an admin of the group and an owner or admin of the organization may mute and remove
   others and end it for everybody, in group calls only.
4. "Back" minimises the call. A call that rings, or waits for the word about recording, can't be minimised.

## Data

The list of past calls is read from the messages of calls that are on the phone: the API has no history of
calls.

Personal data: names and pictures of the people in a call. Nothing of sound or picture is stored.

## Dependencies

`data/repositories/calls`, `chat` and `session`. The video views come through `VideoScope`, the buttons in a
conversation through `CallScope`; both are set in `main.dart`.
