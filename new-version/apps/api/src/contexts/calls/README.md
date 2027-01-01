# calls

Calls between the members of an organization, and their recordings.

Level 4: it asks `organizations`, `authentication` and `chat`. Only `operations` may ask it, and learns two numbers about recordings ([the levels](../../../docs/architecture.md)).

## Glossary

| Word        | What it means here                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| Call        | One for each conversation at a time. It starts when somebody presses the button, and ends for everybody         |
| Route       | `DIRECT`: from one person to the other. `MEDIA_SERVER`: through LiveKit, for groups and for everything recorded |
| Participant | Somebody who is in a call now                                                                                   |
| Room        | The place of a call on the media server. Its name has two random IDs in it: the organization and the call       |
| Recorder    | Egress of LiveKit: it joins the room, and writes one film into the storage                                      |
| Recording   | The film of one call. It belongs to the owners of the organization                                              |
| Access      | Somebody played, downloaded or deleted a recording                                                              |

## Features

- [calls](features/calls/README.md): starting, ringing, answering, leading and ending a call, and its clock.
- [recordings](features/recordings/README.md): recording a call, and what owners do with it.
- [media-server](features/media-server/README.md): what we say to LiveKit and Egress, and what they say to us.
- [neighbours](features/neighbours/README.md): what both ask of conversations, people, settings and connected clients.

Nobody has to confirm the notice about recording to start or to join a call: it stays as in the old version, and everybody sees `recorded` before they answer.

`calls` asks `recordings`, and both ask the other two. Never the other way round.
