# Files

Everything that people upload: attachments of messages, voice messages, and the pictures of people and groups.

## Responsibilities

- Takes files, finds out what they are, and has them checked for viruses.
- Says who may see a file, and makes the links.
- Knows whether a file is used, and deletes it when it isn't.
- Counts how much an organization stores, and refuses what doesn't fit.

Not responsible for: recordings (`calls`), which only count here as a number of bytes; who sees a message (`messages`, by the port below); the limits themselves (the settings of the organization, later its plan).

## How a file becomes ready

```mermaid
flowchart LR
  app[Up to 20 MB: through the API] --> type{Photo?}
  type -->|yes| photo[Saved again in three sizes] --> ready[READY]
  type -->|no| pending[PENDING]
  direct[Larger: straight to the storage] --> copy[Copied to where no link leads] --> pending
  pending -->|job check-files| scan{Type and virus check}
  scan -->|fine| ready
  scan -->|not fine| rejected[REJECTED, content deleted]
  scan -->|storage or scanner away| pending
```

The row is there before the content, and is gone before it: so the storage never has something that no table knows, except for a short time, and that time ends with a job.

## Public API

| Name                                        | Kind    | Purpose                                                                                                                          |
| ------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `FileUses.take(person, fileId, purpose)`    | Service | A message, a person or a conversation uses a file from now on, in the caller's transaction. Answers with its name, type and size |
| `FileUses.hold(organizationId, fileIds)`    | Service | Nobody takes them until the transaction ends. Before looking whether something still uses them                                   |
| `FileUses.release(organizationId, fileIds)` | Service | Nothing uses them any more: they are deleted                                                                                     |
| `FileAudience.answerWith(reader)`           | Port    | The chat says here who sees a file                                                                                               |
| `StorageRoom`                               | Service | `hasRoomFor`, and `countRecording` for `calls`                                                                                   |
| `StorageUsage.usedBytes(organizationId)`    | Service | One number. The only thing here that `operations` may read                                                                       |

## How the chat and files fit together

Whoever uses a file keeps its ID, and knows when the last use ends. Files only know whether it is used at all.

| Side of files                                        | Side of the chat                            | What joins them                                                                           |
| ---------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `FileAudience` (`ChatReader.maySee(person, fileId)`) | `ChatFileReader` in `features/file-access`  | It calls `answerWith` when the app starts                                                 |
| `FileUses.take`                                      | Messages, and the pictures of conversations | They call it in their transaction                                                         |
| `FileUses.hold`, `release`                           | `UnusedFiles` in `features/conversations`   | It holds the files first, and looks then whether another message or conversation has them |

`organizations` can't ask this area, so the pictures of people go the other way: `MemberPictures` of `member-profiles` is answered by `member-picture-files.ts`.

## Business rules

1. The first bytes say what a file is, never its name (`FILE_TYPE_NOT_SUPPORTED`). Plain text has no such bytes: it has to be UTF-8 and be called `.txt`. The list is in `domain/file-type.ts`. It is kept and served with `charset=utf-8`, so that no browser guesses.
2. JPEG, PNG, WebP and AVIF are saved again as WebP, at most 2048, 1024 and 320 pixels wide or high. Place, camera and everything else in the file are gone, and the original isn't kept. More than 50 million pixels are refused before the picture is opened.
3. Everything else, also a GIF, waits for ClamAV. While that is away, the file stays `PENDING` and is tried again after 1, 2, 4 … and at most 60 minutes. It is never let through unchecked.
4. A file of exactly the largest size is allowed. Largest is the least of: 20 MiB through the API, the setting of the organization, `MAX_UPLOAD_MIB`, and 5 MiB for a picture of a person or group.
5. At most 20 files of a person wait for their check (`FILE_PENDING_LIMIT_REACHED`), and a person sends at most 60 a minute.
6. Of four places for checks, one organization has at most two, so that nobody holds up the others.
7. The link of a direct upload takes only the announced type and size. Photos are refused there, because they have to be saved again.
8. Only who uploaded a file can use it, when it is `READY` and was uploaded for that (`FILE_NOT_USABLE`, `FILE_NOT_READY`).
9. A file is seen by who uploaded it, by who sees it in the chat (`FileAudience`), and by the whole organization when it is the picture of a person. Everybody else gets `FILE_NOT_FOUND`, the same as for an ID that doesn't exist.
10. Links are valid for one minute, and those of `/content` for videos and sounds for 5, because a player asks again when somebody jumps. The storage asks nobody, so a link works that long also for who was removed meanwhile. Type and disposition are signed with them. A browser opens only pictures, PDF, MP4 and MP3; everything else is saved, under a name that has an ending of its real type.
11. Room is taken when an upload begins, one after the other for each organization, and looked at again at `completeFileUpload` (`PLAN_LIMIT_REACHED`). All three sizes of a photo count, a rejected file doesn't.
12. Deleted are: what never arrived and what nothing uses, after 24 hours; rejected files after 30 days; the content of a rejected file at once.
13. Neither names of files nor links nor keys are in a log.

## Jobs

| Name                   | When                           | What                                                                                         |
| ---------------------- | ------------------------------ | -------------------------------------------------------------------------------------------- |
| `check-files`          | When a file arrived, or is due | Checks what waits in one organization. A check that broke off is taken over after 10 minutes |
| `delete-file-contents` | When something was deleted     | Empties `chat.content_removals` of one organization                                          |
| `clean-up-files`       | Every hour                     | Rule 12. Starts forgotten jobs again, and says it when files wait for more than an hour      |
| `audit-file-storage`   | Every night                    | Counts the storage again, and says it when ClamAV got no signatures for a week               |

## Data

`chat.files`, `chat.file_pictures` (the sizes of a photo), `chat.content_removals`, `chat.storage_usages` (one row for each organization, changed together with each file). Contents are in the storage, under `organizations/<id>/`, and until they are checked under `incoming/organizations/<id>/`. Keys are random.

Personal data: the name and the content of a file, and who uploaded it; kept until nothing uses it. An erased organization loses its rows first, then its contents, and at last everything else below its folders.

## Dependencies

`organizations`: `OrganizationPolicies` (the largest upload), `DataOwners`, `MemberPictures`. `shared/file-storage`, `shared/file-scan`.
