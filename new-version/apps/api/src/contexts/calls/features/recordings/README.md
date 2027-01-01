# Recordings

Records calls, and lets the owners of the organization play, download and delete them. The strictest rule of this project is here: nobody of the platform can list, name, show, open or delete one ([ADR 0006](../../../../../../../docs/adr/0006-recordings-belong-to-the-organization.md)).

## Responsibilities

- Starting and stopping the recorder, and finding out what became of it.
- Whether there is room on the server for a recording.
- The list, the links, and who opened what.
- Deleting: by an owner, by age, and with the organization.
- Telling everybody that calls are recorded from now on, and the owners when one wasn't.

Not responsible for: whether calls are recorded (`organizations/organization-settings`), and who has confirmed the notice (the same).

## Public API

| Name              | Kind    | Purpose                                                                        |
| ----------------- | ------- | ------------------------------------------------------------------------------ |
| `CallRecorder`    | Service | Records a call, for the feature `calls` only                                   |
| `RecordingUsage`  | Service | How many, and how many bytes, for one organization. All that other areas learn |
| `RecordingKeeper` | Service | Removes them with their organization                                           |

## Business rules

1. Only owners (`recording:read`, `recording:delete`). An admin gets `403`, also for the list. `/v1/operations` has nothing about them, and the audit log neither, because admins and super admins read it.
2. A call that must be recorded doesn't start without its recorder (`RECORDING_UNAVAILABLE`), or without room (`RECORDING_SPACE_FULL`). Room is asked for only at the start.
3. When the recorder fails later, the call goes on. Everybody in the conversation hears that it isn't recorded any more, and the owners get a message and an email. It counts as failed too when the file isn't in the storage, is empty, when the recorder doesn't know it any more, or when it isn't in the room with the people any more.
4. The recorder says by itself how it goes. Once a minute during a call, and every 10 minutes after it, a job asks in case that got lost. After 6 hours it has failed.
5. A call that nobody answered leaves no recording.
6. A link to play is for 5 minutes, and the player asks for a new one when it goes on after that. A link to download is for one minute. Until then it works also for who isn't an owner any more. Each one is written down with the person and the use, before they get it. The same person who plays the same one again within 10 minutes is written down once. Downloads and deletions always.
7. Deleted is for good: nobody finds it from that moment, a job takes the file away, and then the row. The list of accesses and the message of the call stay.
8. Every night, what is older than `recordingRetentionDays` goes. One that is being made never does.
9. Everybody in an organization gets an email when recording is switched on or off, in their language. When it is switched again before that, only the last one counts.
10. A finished recording takes room of the organization's storage, as a file does, and gives it back when it is deleted. It counts above 100 % too: nothing here asks whether there is room in the plan.
11. Names of files and links are never logged. The log doesn't say either which call wasn't recorded.

## The room on the server

`DISK_URGENT_PERCENT` (90) is the limit at which the backups stop writing local copies too. The API measures the disk itself, as `df` does, and refuses a recorded call from there on.

- **What it measures:** the disk under its own container. Docker keeps containers and named volumes of a server on one disk, so it is the disk on which SeaweedFS writes.
- **When that is wrong:** the storage is on another server, or its volume on a disk of its own. Then the number says nothing about it, and `DiskRecordingSpace` has to be replaced.
- SeaweedFS knows its own free space, but says it only inside its container: its S3 address, the only one that we reach, has no such question.
- The number is from the moment of the start. Several calls that start together can use more than is left above it. The last percent are for that, and the alarm of the server comes at 80.
- A full **plan** never stops a call.

## Data

`calls.recordings`, and `calls.recording_accesses`, whose rows outlive the recording. The files are in the storage below `recordings/`, under a random name.

Personal data: who was in a call, and their voices and pictures; kept as long as the organization says. Who opened a recording; kept until the organization is removed.

## Dependencies

- `media-server`: the recorder. `neighbours`: names, settings, owners, clients, and the sum of the storage.
- `shared/file-storage`, `shared/email`.
