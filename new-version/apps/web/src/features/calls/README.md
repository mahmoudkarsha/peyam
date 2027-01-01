# Calls

Voice and video calls of the conversations of an organization, between two browsers or through the media server.

## Responsibilities

- Calling, ringing, accepting, declining, joining a call that goes on, and the way back into one after a lost connection or a
  reload.
- A call that rings while the page is behind other windows is also shown as a notification (`notifications`).
- The window of a call, large or small, with microphone, camera, screen, devices, who is there and who speaks.
- What those who run a call may do: mute, remove, end it for everybody.
- `/calls`: what goes on now, and the calls that are over.

## Public API

| Name                                      | Kind      | Purpose                                                                       |
| ----------------------------------------- | --------- | ----------------------------------------------------------------------------- |
| `CallArea`                                | component | Around all pages of an organization. Everything of a running call lives in it |
| `CallButtons({ target, isChannel })`      | component | For the head of a conversation: call by voice or with video, or join          |
| `CallMessage({ message, isOwn, target })` | component | A `CALL` message in a conversation, with its button                           |
| `CallTarget`                              | type      | Whom a call goes to                                                           |
| `targetOfConversation`                    | function  | Makes a `CallTarget` from a conversation                                      |
| `clock`                                   | function  | A length of time as `3:20`                                                    |
| `loadCallsPage`                           | loader    | The page, for the router                                                      |

## How it works

`domain/call-state.ts` has the states of a call and what changes them, as one pure function. `data/` has what a call holds
open (`run.ts`), the two ways of a call (`direct-link.ts` between two browsers, `room-link.ts` through LiveKit) and what the
server says (`call-events.ts`). `presentation/` only draws the state.

## Business rules

1. Camera and microphone open only after the user pressed something, and go off before anything else happens when the call
   ends, the page closes, the user logs out or is removed. A device that the browser gives too late is closed at once.
2. Joining never starts the camera. Without a microphone nobody can call, but anybody can join and listen.
3. Before a recorded call, the user is asked. In one, everybody always sees the sign, and it stays when the recording stops.
4. A direct call ends with the live connection of either side. One through the media server goes on without it.
5. One call at a time. A call that comes in the middle of another one doesn't ring.
6. A screen in a call through the media server has its sound when the person allows it in the browser's question. The sound
   comes and goes with the picture, and the microphone's button doesn't touch it. A direct call has one place for sound, which is
   the voice. The app's own tab is never offered.
7. With more than six people in a group, who speaks is large and the others stand beside them, as in the phone app.
8. Descriptions, candidates, addresses and tokens go into no log and no error report: of a failure, only its name.

## Data

The live connection (`shared/live`), and of the API `/v1/calls`, `/v1/past-calls`, `/v1/relay-credentials`,
`/v1/organization-settings`, `/v1/conversations`. The list of past calls comes page after page, and the server picks the missed
ones. A message of a call that is new or changed, and a conversation that the user loses, load it again.

Personal data: the names of the people in a call, shown and never stored. `sessionStorage` has the IDs of the user and of the
group call that the tab is in, until the call ends.

## Dependencies

`authentication` for who is logged in and what they may do, `notifications` for a call that rings behind other windows. `livekit-client`, loaded with the first call through the media
server.
