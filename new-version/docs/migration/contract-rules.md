# The contract of chat and calls: what moved, and the rules behind it

For `contracts/openapi.yaml` and `contracts/asyncapi.yaml`: members, organization settings, conversations, messages, files, presence, notifications, calls and recordings. A contract says what is sent. This page says what it can't: who may, who is told, and in which order.

Old files are in `apps/server/src/` unless a path says otherwise. **Fault** marks what the old version does wrong and the new one does right.

## 1. From old to new

### Words

| Old                             | New                                | Old                                   | New                                      |
| ------------------------------- | ---------------------------------- | ------------------------------------- | ---------------------------------------- |
| `uid`                           | `clientMessageId` (a UUID)         | `mode: p2p`, `sfu`                    | `route: DIRECT`, `MEDIA_SERVER`          |
| `seq`, `lastSeq`                | `number`, `lastNumber`             | `durationSec`                         | `durationSeconds`                        |
| `deliveredSeq`, `readSeq`       | `deliveredNumber`, `readNumber`    | `canCreateGroups`                     | `createsGroups`                          |
| `updatedAt` of a message        | `changedAt`                        | `recordCalls`, `recordCallsChangedAt` | `recordingEnabled`, `recordingChangedAt` |
| `mime`, `size`                  | `contentType`, `sizeBytes`         | `allowCalls`, `allowVideo`, …         | `callsEnabled`, `videoEnabled`, …        |
| `image`, `avatarFileId`         | `pictureFileId`                    | `maxUploadMB`                         | `maxUploadSizeBytes`                     |
| `lastSeen`                      | `lastSeenAt`                       | kinds `audio`, `video`, `screen`      | `MICROPHONE`, `CAMERA`, `SCREEN`         |
| `sdp`                           | `offer`, `answer`                  | values such as `group`, `admin`       | `GROUP`, `ADMIN`                         |
| `senderId`, `startedBy` (an ID) | `sender`, `startedBy` (a `Person`) | `status: ended`, `missed` of a call   | `outcome: COMPLETED`, `MISSED`           |
| `null` for "there is none"      | the field is missing               | `active` of a recording               | `RECORDING`                              |

### Endpoints

"Other half" is the contract of login, customers and the console, which another part of the migration writes.

| Old                                                  | New                                                                            | What is different                                                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health/live`, `/ready`                     | Not in the contract                                                            | The guide's health checks                                                                                           |
| `GET /api/me`                                        | Other half, `GET /v1/me`                                                       | Settings are `getOrganizationSettings`, the notice is `getRecordingNotice`, handle and bio are `getMyMemberProfile` |
| `POST /api/me/recording-notice/ack`                  | `POST /v1/recording-notice/confirm`                                            | Answers with the notice                                                                                             |
| `PATCH /api/me/profile`                              | `PATCH /v1/me/member-profile` for `bio`                                        | `name` is in the other half                                                                                         |
| `PUT`, `DELETE /api/me/avatar`                       | `PATCH /v1/me/member-profile` with `pictureFileId`                             | `null` removes it. The picture belongs to one organization, see decision 9                                          |
| `GET /api/contacts/verify`                           | `GET /v1/member-profiles?handle=`                                              | Not found is an empty list, not `HANDLE_NOT_FOUND`                                                                  |
| `GET /api/members/lookup?ids=`                       | `GET /v1/member-profiles?userId=`                                              | At most 100, and seldom needed: names and pictures come with everything                                             |
| `GET /api/members`                                   | `GET /v1/members`                                                              | Pages, and a search                                                                                                 |
| –                                                    | `POST /v1/members`, `GET /v1/members/{userId}`                                 | New: plan question 7                                                                                                |
| `PATCH /api/members/{userId}`                        | `PATCH /v1/members/{userId}`                                                   | –                                                                                                                   |
| `DELETE /api/members/{userId}`                       | `DELETE /v1/members/{userId}`                                                  | –                                                                                                                   |
| `POST /api/members/{userId}/revoke-sessions`         | `DELETE /v1/members/{userId}/sessions`                                         | No count in the answer                                                                                              |
| `POST /api/org/force-logout-all`                     | `DELETE /v1/member-sessions`                                                   | No count in the answer                                                                                              |
| `GET`, `PATCH /api/org/settings`                     | `GET`, `PATCH /v1/organization-settings`                                       | Says too what the server can do: `groupCallsAvailable`, `recordingAvailable`                                        |
| `GET /api/org/stats`                                 | `GET /v1/organization-overview`                                                | With the storage of the plan                                                                                        |
| `GET /api/org/export`                                | `GET /v1/organization-export`                                                  | A last line `END` shows that it is complete                                                                         |
| `POST /api/org/leave`                                | Other half (organizations)                                                     | Its effects here are those of removing a member                                                                     |
| `/api/invitations/…` (3)                             | Other half                                                                     | –                                                                                                                   |
| `GET /api/conversations`                             | `GET /v1/conversations`                                                        | Pages. Names, pictures and `changesCursor` are in it                                                                |
| `GET`, `PATCH`, `DELETE /api/conversations/{id}`     | The same under `/v1`                                                           | –                                                                                                                   |
| `POST /api/conversations/direct`                     | `PUT /v1/direct-conversations/{userId}`                                        | `PUT`, because again gives the same one                                                                             |
| `POST /api/conversations/groups`                     | `POST /v1/conversations`                                                       | `memberUserIds`, and a picture at once                                                                              |
| `POST /api/conversations/{id}/members`               | The same under `/v1`                                                           | –                                                                                                                   |
| `DELETE /api/conversations/{id}/members/{userId}`    | The same under `/v1`                                                           | –                                                                                                                   |
| `PUT /api/conversations/{id}/members/{userId}/role`  | `PATCH /v1/conversations/{conversationId}/members/{userId}`                    | –                                                                                                                   |
| –                                                    | `GET /v1/conversations/{conversationId}/members`                               | New: the members left the conversation itself, see decision 4                                                       |
| `GET /api/conversations/{id}/messages?beforeSeq=`    | `GET /v1/conversations/{conversationId}/messages?beforeNumber=`                | Also `afterNumber`. At most 100, not 200                                                                            |
| `GET /api/conversations/{id}/messages?updatedSince=` | `GET /v1/changes?cursor=`                                                      | One request for all conversations                                                                                   |
| –                                                    | `POST /v1/conversations/{conversationId}/messages`, `PUT …/receipt`            | New: over HTTP too                                                                                                  |
| `POST /api/files`                                    | `POST /v1/files`, over 20 MB `POST /v1/file-uploads` and `/complete`           | `purpose` is in the form, not in the address. New: the states of the virus check                                    |
| `GET /api/files/{id}`                                | `GET /v1/files/{fileId}` for links, `GET /v1/files/{fileId}/content` for `src` | The storage sends the file and answers to ranges                                                                    |
| –                                                    | `DELETE /v1/files/{fileId}`                                                    | New: for a file that wasn't sent                                                                                    |
| `GET /api/avatars/{userId}`                          | `GET /v1/files/{fileId}/content?size=SMALL`                                    | `pictureFileId` comes with every person                                                                             |
| `GET /api/push/config`                               | `GET /v1/push-settings`                                                        | –                                                                                                                   |
| `POST`, `DELETE /api/push/subscriptions`             | `POST /v1/push-subscriptions`, `DELETE …/{subscriptionId}`                     | Deleted by ID, not by address                                                                                       |
| `POST`, `DELETE /api/push/devices`                   | `POST /v1/push-devices`, `DELETE …/{deviceId}`                                 | Deleted by ID, so the token isn't sent again                                                                        |
| `/api/platform/orgs…`, `/api/platform/stats` (6)     | Other half                                                                     | –                                                                                                                   |
| `GET /api/calls/turn-credentials`                    | `GET /v1/relay-credentials`                                                    | `expiresAt`, not `ttlSeconds`                                                                                       |
| `GET /api/calls/pending`                             | `GET /v1/calls?myState=RINGING`, `GET /v1/calls/{callId}`                      | –                                                                                                                   |
| `GET /api/calls/active`                              | `GET /v1/calls`                                                                | –                                                                                                                   |
| `POST /api/calls/{id}/join`                          | `POST /v1/calls/{callId}/join`                                                 | –                                                                                                                   |
| `POST /api/calls/{id}/mute`                          | `POST /v1/calls/{callId}/mute`                                                 | –                                                                                                                   |
| `POST /api/calls/{id}/remove`                        | `DELETE /v1/calls/{callId}/participants/{userId}`                              | –                                                                                                                   |
| `POST /api/calls/{id}/end-all`                       | `POST /v1/calls/{callId}/end`                                                  | –                                                                                                                   |
| –                                                    | `POST /v1/calls`, `POST /v1/calls/{callId}/reject`                             | New: a phone that a notification woke can reject without a live connection                                          |
| `POST /api/calls/livekit/webhook`                    | `POST /v1/media-server-events`                                                 | In the contract, with `x-no-client: true`: generated clients leave it out                                           |
| `GET /api/org/recordings`                            | `GET /v1/recordings`, `GET /v1/recordings/{recordingId}`                       | An ID of its own, not that of the call                                                                              |
| `GET /api/org/recordings/{callId}/file`              | `POST /v1/recordings/{recordingId}/links`                                      | A link for 5 minutes (a download: 1). `POST`, because each is written down                                          |
| `DELETE /api/org/recordings/{callId}`                | `DELETE /v1/recordings/{recordingId}`                                          | –                                                                                                                   |
| `GET /api/org/recordings/access-log`                 | `GET /v1/recording-accesses`                                                   | Pages, and for one recording                                                                                        |
| `/api/platform/orgs/{orgId}/recordings…` (4)         | **None**                                                                       | [ADR 0006](../adr/0006-recordings-belong-to-the-organization.md)                                                    |

### Live messages to the server

| Old                                                     | New                                                           | What is different                                                               |
| ------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| the connection with `auth.token`                        | `auth.ticket` of `createLiveTicket`                           | [ADR 0004](../adr/0004-live-connection-with-socket-io.md)                       |
| `auth.callProtocol`                                     | None                                                          | It told old phone apps from new ones. An old app can't speak to this API at all |
| `message:send`                                          | `MESSAGE_SEND`                                                | –                                                                               |
| `message:edit`, `message:delete`                        | `updateMessage`, `deleteMessage`                              | HTTP only, see decision 5                                                       |
| `receipt:delivered`, `receipt:read`                     | `RECEIPT_SEND`                                                | One message with one or both numbers                                            |
| `typing`                                                | `TYPING_SEND`                                                 | –                                                                               |
| `poke`                                                  | `POKE_SEND`                                                   | –                                                                               |
| `presence:query`                                        | `listPresences`                                               | HTTP only                                                                       |
| `call:start`                                            | `CALL_START`                                                  | `callId` is there for a direct call too, not empty                              |
| `call:invite`                                           | `CALL_OFFER`                                                  | Only the offer: the call was made by `CALL_START`                               |
| `call:answer`                                           | `CALL_ANSWER`                                                 | –                                                                               |
| `call:ice`                                              | `ICE_CANDIDATE_SEND`                                          | –                                                                               |
| `call:reject`                                           | `CALL_REJECT`                                                 | –                                                                               |
| `call:end`                                              | `CALL_HANG_UP`                                                | –                                                                               |
| `call:screen`                                           | `SCREEN_SHARING_SEND`                                         | –                                                                               |
| `call:join`, `call:mute`, `call:remove`, `call:end-all` | `joinCall`, `muteParticipant`, `removeParticipant`, `endCall` | HTTP only, as they were already                                                 |

### Live messages from the server

| Old                     | New                             | What is different                                                  |
| ----------------------- | ------------------------------- | ------------------------------------------------------------------ |
| `message:new`           | `MESSAGE_CREATED`               | –                                                                  |
| `message:updated`       | `MESSAGE_CHANGED`               | –                                                                  |
| `receipt:update`        | `RECEIPT_CHANGED`               | With `deliveredToAllNumber` and `readByAllNumber`                  |
| `conversation:upsert`   | `CONVERSATION_CHANGED`          | –                                                                  |
| `conversation:removed`  | `CONVERSATION_REMOVED`          | –                                                                  |
| `typing`                | `TYPING_CHANGED`                | With the person                                                    |
| `poke`                  | `POKED`                         | With the person                                                    |
| `presence`              | `PRESENCE_CHANGED`              | –                                                                  |
| `call:incoming`         | `CALL_RINGING`                  | A whole `Call`                                                     |
| `call:ringing`          | None                            | The old server never sends it                                      |
| `call:started`          | `CALL_STARTED`                  | A whole `Call`                                                     |
| `call:answered`         | `CALL_ANSWERED`                 | –                                                                  |
| `call:ice`              | `ICE_CANDIDATE_ADDED`           | –                                                                  |
| `call:ended`            | `CALL_ENDED`                    | No `busy`: that was never sent, and comes as an error to who calls |
| `call:participants`     | `CALL_PARTICIPANTS_CHANGED`     | With names, at most once a second                                  |
| `call:recording`        | `CALL_RECORDING_CHANGED`        | –                                                                  |
| `call:screen`           | `SCREEN_SHARING_CHANGED`        | –                                                                  |
| `call:recording-failed` | `RECORDING_FAILED`              | –                                                                  |
| `org:recording-notice`  | `RECORDING_NOTICE_CHANGED`      | –                                                                  |
| `org:settings`          | `ORGANIZATION_SETTINGS_CHANGED` | With the settings, so that nobody asks for them                    |
| `session:force-logout`  | `ENDED` with a reason           | `SECOND_STEP_REQUIRED` is new: the app leads to where it is set up |
| –                       | `READY`, `FILE_CHECKED`         | New                                                                |

### Error codes with another name

| Old                                                                                 | New                                                                                           |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `OWNER_ONLY`                                                                        | `FORBIDDEN`                                                                                   |
| `INVALID`, `INTERNAL`                                                               | `VALIDATION_FAILED`, `INTERNAL_ERROR`                                                         |
| `HANDLE_TAKEN`                                                                      | `MEMBER_HANDLE_TAKEN`                                                                         |
| `CANNOT_CREATE_GROUPS`, `CHANNEL_READ_ONLY`                                         | `FORBIDDEN`, `CONVERSATION_READ_ONLY`                                                         |
| `UNSUPPORTED_TYPE`, `NOT_AN_IMAGE`                                                  | `FILE_TYPE_NOT_SUPPORTED`                                                                     |
| `CALLS_DISABLED`, `VIDEO_DISABLED`, `GROUP_CALLS_DISABLED`, `SCREEN_SHARE_DISABLED` | `CALL_DISABLED`, `CALL_VIDEO_DISABLED`, `CALL_GROUP_DISABLED`, `CALL_SCREEN_SHARING_DISABLED` |
| `CALLS_NOT_ALLOWED`                                                                 | `CALL_NOT_SUPPORTED`                                                                          |
| `ALREADY_IN_CALL`, `BUSY`                                                           | `CALL_ALREADY_JOINED`, `CALL_BUSY`                                                            |
| `NOT_IN_CALL`                                                                       | `CALL_NOT_JOINED` (you), `CALL_PARTICIPANT_NOT_FOUND` (the other person)                      |
| `SFU_REQUIRED`, `SFU_UNAVAILABLE`                                                   | `CALL_NEEDS_MEDIA_SERVER`, `MEDIA_SERVER_UNAVAILABLE`                                         |
| `INVALID_SIGNATURE`, `TENANT_MISMATCH`                                              | `MEDIA_SERVER_SIGNATURE_INVALID`, `MEDIA_SERVER_EVENT_MISMATCH`                               |
| `NO_ACTIVE_ORG`, `NOT_MEMBER`                                                       | `NO_ORGANIZATION`                                                                             |
| `ORG_SUSPENDED`                                                                     | `ORGANIZATION_SUSPENDED`                                                                      |
| `CLIENT_UPGRADE_REQUIRED`                                                           | None, see `auth.callProtocol`                                                                 |

## 2. Rules for each tag

Everything here happens in the organization of the login. What belongs to another one doesn't exist (`404`), and is never named in an error.

### Who may

| Permission                                                                                                    | Owner | Admin                   | Member                    |
| ------------------------------------------------------------------------------------------------------------- | ----- | ----------------------- | ------------------------- |
| `member:read`, `create`, `update`, `delete`                                                                   | Yes   | Yes, but not for owners | –                         |
| `memberProfile:read`                                                                                          | Yes   | Yes                     | Yes                       |
| `organizationSettings:read`                                                                                   | Yes   | Yes                     | Yes                       |
| `organizationSettings:update`                                                                                 | Yes   | –                       | –                         |
| `organizationOverview:read`                                                                                   | Yes   | Yes                     | –                         |
| `organizationExport:read`                                                                                     | Yes   | –                       | –                         |
| `conversation:read`, `message:read`, `message:create`, `file:read`, `file:create`, `call:read`, `call:create` | Yes   | Yes                     | Yes                       |
| `conversation:create`                                                                                         | Yes   | Yes                     | Only with `createsGroups` |
| `recording:read`, `recording:delete`                                                                          | Yes   | –                       | –                         |

From `auth/access.ts`, `auth/org-context.ts`. The role in a conversation is another thing: an owner of the organization who isn't an admin of a group can't change it, and one who isn't in it doesn't see it.

### members

- Only owners and admins see the list with email addresses. Everybody else finds people by the whole handle or by ID (`orgs/members.controller.ts`).
- Contacts were kept on each device, and stayed after a logout. The new apps delete what they keep at the logout (a shared computer), so the contacts are at the server (`/v1/me/contacts`): they stay, and are the same on the phone and in the browser. `Me.createsGroups` says whether to offer a new group.
- A handle is unique without regard to upper and lower case, in each organization (`orgs/member-profiles.service.ts`).
- A new member gets a handle from the part of the email before `@`: at most 24 characters, with a number when it is taken (`orgs/member-profiles.service.ts`).
- Only owners make owners, change them or remove them. The last one stays an owner (`orgs/members.controller.ts`).
- Removed, or left: out of every group and channel, live connections end with `MEMBERSHIP_ENDED`, the call too, the profile is deleted. Direct conversations and messages stay (`orgs/members.service.ts`).
- **Fault:** when the removed person was the last admin of a group, nobody became admin. The oldest member does now, as when leaving (`orgs/members.service.ts`).
- Each group that lost somebody is sent as `CONVERSATION_CHANGED` to those who stay.
- The request that removes somebody, or with which they leave, ends their access at once: requests, live connections and a direct call. The member lists of their groups, and a call over the media server, follow by a job a moment later.
- Leaving has no confirmation in the API: the apps ask before they send it (lead, comparison of 2027-01-01).
- Signing out everywhere ends the live connections with `SIGNED_OUT_BY_ADMIN`, and takes the person out of the call (`auth/auth.hooks.ts`).
- Signing everybody out leaves out the person who asks, with all their devices (`orgs/members.controller.ts`).
- With a temporary password, only the password change and logging out work: no ticket, no message, nothing else. New.
- The temporary password is never in an answer, an email, a log or the audit log. Adding and removing people, and every change of a role, is in the audit log. New.
- Every other owner gets an email, in their language, when somebody is added as an owner or becomes one. New.
- Whether an address has an account, or is with another customer, is said clearly (`ACCOUNT_EXISTS`, `ACCOUNT_IN_OTHER_CUSTOMER`), but not without end: after 10 such refusals in an hour for one person, or 20 for one organization, adding and inviting answer `429`. New.
- In the audit log of an organization, what was done in the console is done by `PLATFORM`: without the ID, the email address and the client address of who it was. New.

### organization-invitations

- Nobody is invited as an owner: the contract has no such value. An owner makes a member one (lead, comparison of 2027-01-01).
- The list has only open invitations. A cancelled one leaves it (lead, comparison of 2027-01-01).
- Looking at a link that no longer works shows its state, without an error (lead, comparison of 2027-01-01).
- A link that was used says `ORGANIZATION_INVITATION_NOT_PENDING`, not that it doesn't exist (lead, comparison of 2027-01-01).
- The subject of the email doesn't name the organization. Its text does (lead, comparison of 2027-01-01).

### organization-settings

- Counts at once in every copy of the API. The old one kept settings for 30 seconds (`orgs/org-settings.service.ts`).
- Every change goes to the whole organization as `ORGANIZATION_SETTINGS_CHANGED` (`orgs/members.controller.ts`).
- One device: a new login, or changing into the organization, ends the person's other logins with `SIGNED_IN_ELSEWHERE`. Switching it on ends nobody at once (`auth/auth.hooks.ts`).
- Recording can only be switched on when the server has a recorder. Switching it off always works (`calls/recording-settings.service.ts`).
- When `recordingEnabled` changes: `recordingChangedAt` is set, `RECORDING_NOTICE_CHANGED` goes to everybody, and a job sends an email and a notification to each member in their language. A job that a newer change overtook sends nothing (`worker/processors.ts`).
- The notice is `PENDING` until this person confirmed this change. Who joined while recording is on gets it. Who joined after it was switched off gets `NONE` (`calls/call-policy.ts`).
- A confirmation never counts for a change that comes later, and an older one never replaces a newer one (`orgs/me.controller.ts`, `orgs/member-profiles.service.ts`).
- A shorter time to keep recordings deletes the older ones with the next daily job (`worker/processors.ts`). The app says so before saving.
- The upload limit is never above what the virus check takes. The server knows its number, and refuses a higher one without naming it. New.

### organization-overview

- Online are those with a live connection in the last 60 seconds (`presence/presence.service.ts`).
- Storage counts files, pictures and recordings together. It isn't split, because admins see it too and recordings are only for owners.
- `NEARLY_FULL` from 80 %, `FULL` from 100 %. The owners get an email and a notification once for each step up (plan question 18). New.

### organization-export

- Owners only. Written while it is read, so its size doesn't matter (`orgs/members.controller.ts`).
- Order: organization, members, conversations, then messages by conversation and number, then `END`.
- It has no recording and no link to one. A message of a call says only `recorded` ([ADR 0006](../adr/0006-recordings-belong-to-the-organization.md)).
- Every export is in the audit log. New.

### conversations

- Two people have one direct conversation. It can't be renamed, left or deleted, and has no admins: `myRole` is `MEMBER` for both (`conversations/conversations.service.ts`).
- Who makes a group is its admin. People who aren't in the organization are left out without an error (`conversations/conversations.service.ts`).
- The same person twice in the request for a new group is refused. The app sends each of them once (lead, comparison of 2027-01-01).
- Who joins sees only later messages. `unreadCount`, `lastMessage` and the history begin there. Who comes back begins again (`conversations/conversations.service.ts`).
- The last admin leaves: the oldest member becomes admin. The last member leaves: the group and its messages are deleted (`conversations/conversations.service.ts`).
- After each change, everybody in it gets `CONVERSATION_CHANGED`, each with their own numbers. **Fault:** with more than 256 members nobody was told. Now a job tells them (`conversations/conversations.service.ts`).
- Removed, left or deleted: `CONVERSATION_REMOVED` to those concerned, and nothing of this conversation after it.
- Deleting a group doesn't touch the recordings of its calls: they belong to the organization (`conversations/conversations.service.ts`).
- **Fault:** the picture of a group wasn't checked: any ID was taken. Now it must be a `READY` file of the same person with the right purpose (`conversations/conversations.service.ts`).
- A call that goes on in a deleted group ends with `ENDED_BY_MODERATOR`. Who is removed from the group is removed from its call. New.

### messages

- The number is given in the transaction that stores the message, one after the other, without gaps (`conversations/messages.service.ts`).
- The same `clientMessageId` from the same person gives the stored message, and nobody is told again. From somebody else it is refused (`conversations/messages.service.ts`).
- The sender has read their own message: their numbers go up with it (`conversations/messages.service.ts`).
- Order: stored, then `MESSAGE_CREATED` to everybody in it, also all devices of the sender, then the answer to the sender. So a device can hear of its own message before the answer: both have the same `clientMessageId`. Notifications go to who is offline.
- In a channel only admins write. Members read (`conversations/messages.service.ts`).
- Only the sender edits, and only `TEXT`. There is no limit in time (`conversations/messages.service.ts`).
- The sender deletes, and in a group or channel its admins. Text and file are removed for good, and a quote of it shows no text. The row stays, so that numbers have no gap (`conversations/messages.service.ts`).
- **Fault:** a quote was looked up without the organization, and could show text from before the reader joined. Now it is without text then (`conversations/messages.service.ts`).
- Receipts only go up, never above the last message, and read means delivered (`conversations/messages.service.ts`).
- A receipt that changes nothing isn't sent again (lead, comparison of 2027-01-01).
- With more than 256 members, `RECEIPT_CHANGED` goes only to the person's own devices (`conversations/messages.service.ts`).
- `CALL` messages are made by the server, with who started the call as the sender. They cause no notification (`calls/calls.service.ts`).
- When a recording is ready, `recorded` of its message becomes `true`, with `MESSAGE_CHANGED` (`calls/recordings.service.ts`).
- `listChanges` never misses a change that was being stored at the moment of the last request. The cursor is opaque: it isn't a time that a client may make.

### files

- The first bytes say what a file is. Text must be UTF-8 and called `.txt` (`files/files.service.ts`).
- A message, a person or a group takes only a `READY` file of the same person with the right purpose (`files/files.service.ts`).
- Who sees a file: who uploaded it, the members of a conversation where it was sent (not before they joined), and everybody for a picture of a person (`files/files.service.ts`).
- A recording is never a file here. Its ID gives `404` (`files/files.service.ts`).
- Pictures of people and groups: at most 5 MB, whatever the organization allows (`files/files.controller.ts`).
- Photos are saved again in three sizes and are `READY` at once. Everything else waits for the virus check, and `FILE_CHECKED` goes to all devices of who uploaded it. New.
- The user hears only that a file wasn't accepted, never the name of a virus. New.
- Full storage refuses every new file with `PLAN_LIMIT_REACHED`, before a link is made. Messages without a file go on (plan question 18). New.
- Checked again at `complete`: two uploads at once can't go over the limit together. New.
- A link of `getFile` and behind `getFileContent` works for 1 minute, and for 5 minutes when a player needs it: sound and video. A player that goes on after that asks for a new one. New: the old version sent the file itself.
- **Accepted exception:** whoever has a link gets the file until it ends, also when they were removed in between, their login ended or the file was deleted for them. That is 1 minute, or 5 for sound, video and a recording that plays. The storage knows no logins, and a player needs its link for each part. Shorter links would stop players while somebody listens.
- A file that nothing uses is deleted after 24 hours. New.

### presence

- Online from the first live connection until 60 seconds after the last sign of life (`presence/presence.service.ts`).
- `PRESENCE_CHANGED` goes to the whole organization, only for the first and the last connection of a person (`realtime/chat.gateway.ts`).
- A phone that only gets notifications is offline.

### notifications

- They belong to the login on this device. Logging out, or being signed out, deletes them. **Fault:** the old ones stayed (`push/push.module.ts`).
- One browser or phone belongs to one person: another login on it takes it over (`push/push.module.ts`).
- Only who is offline gets one for a message, with at most 140 characters of it (`worker/processors.ts`).
- What a push service says no longer exists is deleted (`worker/processors.ts`).
- Titles carry `PLATFORM_NAME` or the name of the sender, in the language of the person. **Fault:** the old name was fixed in the code (`worker/processors.ts`, `infra/mail-templates.ts`).
- They never say that a recording exists, except the notice that recording was switched on or off.

What comes with a notification, for the phone and the service worker. A browser gets it as `{ title?, body?, tag, data }`, with these fields in `data`:

| `type`                     | Old                | Fields                                                                                   | Lives                     |
| -------------------------- | ------------------ | ---------------------------------------------------------------------------------------- | ------------------------- |
| `MESSAGE_CREATED`          | `message`          | `organizationId`, `conversationId`, `messageId`                                          | 1 hour                    |
| `CALL_RINGING`             | `call`, `sfu-call` | `organizationId`, `conversationId`, `callId`, `route`, `video`, `recorded`, `callerName` | 45 seconds, high priority |
| `CALL_ENDED`               | `call-ended`       | `callId`                                                                                 | 45 seconds, high priority |
| `CALL_STARTED`             | `call-started`     | `organizationId`, `conversationId`, `callId`                                             | 10 minutes                |
| `RECORDING_NOTICE_CHANGED` | `recording-notice` | `organizationId`, `recordingEnabled`, `changedAt`                                        | 1 hour                    |

### live-tickets

- A ticket is for one login and its organization. Changing the organization ends the connection with `ORGANIZATION_CHANGED` (`auth/auth.hooks.ts`).
- At most 10 connections for each person. The number for an organization is a setting of the server.
- Over HTTP and over the live connection the same limit counts for the same thing: a person can't send twice as much with both.
- **New limits**, because the old version had none: `CALL_ANSWER` 20, `CALL_REJECT` and `CALL_HANG_UP` 30 in a minute, editing and deleting 60 in a minute together. All others are those of `realtime/chat.gateway.ts`.

### calls

- The server chooses the route. Recorded, or a group: `MEDIA_SERVER`. Else `DIRECT` (`calls/call-policy.ts`).
- **Fault:** with recording on, the old server allowed group calls that the organization had switched off. The switch now always counts (`calls/call-policy.ts`).
- Checked in this order: calls allowed, video allowed, not a channel, group calls allowed, media server there, recorder there, room for the recording, no call in this conversation, you in no other call, the other person free (`calls/call-policy.ts`, `calls/sfu-calls.service.ts`).
- One call for each conversation, and one for each person (`calls/calls.service.ts`).
- The calls that are over (`listPastCalls`) are the `CALL` messages: only of conversations that the person is in now, from after they joined, and not deleted. `missed` means that nobody answered and somebody else started it. New: the old app picked them from the messages that it had.
- It rings for 45 seconds. A group with more than 16 people doesn't ring: they get `CALL_STARTED` and a normal notification (`calls/sfu-calls.service.ts`).
- In a group, who is in another call doesn't hear it ring (`calls/sfu-calls.service.ts`).
- `CALL_STARTED` goes to the whole group. In a direct conversation the other person gets only `CALL_RINGING`, also when the call is recorded (`calls/sfu-calls.service.ts`).
- Direct: it belongs to the two connections that sent the offer and the answer. One is lost: `CALL_ENDED` with `FAILED` (`calls/p2p-calls.service.ts`).
- Direct: `CALL_START` without an offer for 15 seconds is dropped, without a message in the conversation. New.
- Rejecting ends a call between two, also one through the media server. In a group only your devices stop ringing (`calls/sfu-calls.service.ts`).
- The last one out ends a group call. Nothing of a call is kept for more than 4 hours, so it ends by then (`calls/call-keys.ts`).
- Mute, remove and end for others: who started it, an admin of the group, an owner or admin of the organization. Only while they are in the call themselves (`calls/sfu-calls.service.ts`).
- Who muted or removed somebody, or ended a call for everybody, is in the organization's audit log, about the conversation and without the ID of the call. The platform sees that it happened, not in which conversation or to whom (`calls/call-records.service.ts`).
- Muting somebody who isn't connected to the media server is `CALL_PARTICIPANT_NOT_FOUND`. What is off already stays off, without an entry. A muted screen is no longer shared, and everybody is told (`calls/sfu-calls.service.ts`).
- Removed means out for 5 minutes: the person gets `CALL_ENDED` with `REMOVED`, the others `CALL_PARTICIPANTS_CHANGED` (`calls/sfu-calls.service.ts`).
- One screen at a time. A new one takes the place of the old one, and the whole conversation is told of both (`calls/sfu-calls.service.ts`). In a direct call only the other side is told (`calls/p2p-calls.service.ts`).
- The token of the media server is for one person and one call, and lives 10 minutes. Who loses the login loses their place (`calls/livekit/livekit.service.ts`).
- At the end there is one `CALL` message, `MISSED` when nobody answered (`calls/calls.service.ts`).
- The old `mode` of a call that is over is left out, in its message and in the list of recordings: no app showed it (lead, comparison of 2027-01-01).
- **A recorded call with no room on the server** isn't started: `RECORDING_SPACE_FULL`, over HTTP and live. A call that isn't recorded starts. A running one goes on. The answer has no numbers, and the log and the console have them. A full **plan** never stops a call: it is recorded all the same (plan question 18). New.
- Whether there is room is asked when a call starts, never while somebody joins.
- Relay credentials are made for one person. They end after two minutes instead of an hour, and a call that began before goes on (`calls/calls.service.ts`). One person has at most 10 connections through the relay.
- Events of the media server: the signature covers the body, the same event counts once within 24 hours, unknown rooms are ignored (`calls/livekit/livekit-webhook.service.ts`).

### recordings

- Only owners, at every endpoint. An admin gets `403`, also for the list (`calls/recordings.controller.ts`).
- Nothing in the other half may show, name or list one. The console has two numbers for each organization: how many, and how many bytes.
- Every link is written down with the person and the use. The same person playing the same recording again within 10 minutes is written down once; downloads and deleting always (`calls/recordings.service.ts`).
- A link for playing works for 5 minutes, and one for a download for 1 minute, enough to begin it. The exception under "files" counts here too. New.
- A call that nobody answered leaves no recording: whoever waited alone isn't kept. The old version kept it. New, decided by the owner on 2027-01-01.
- The list of accesses stays when a recording is deleted (`calls/recordings.service.ts`).
- Deleted for good: the file goes, the message of the call stays, with `recorded` as it was (`calls/recordings.service.ts`).
- Links and names of files of recordings are never logged. The key in the storage says nothing about the organization's people.
- `RECORDING_FAILED` goes to the owners' devices, and they get an email (`worker/processors.ts`).
- A daily job deletes what is older than `recordingRetentionDays`. A running one is never deleted (`worker/processors.ts`).

### subscriptions

All of it is new. The guide's pages are `docs/guide/choices/payments/`.

- One plan for each customer, for all its organizations together. Super admins make, change and retire the plans in the console ([ADR 0010](../adr/0010-plans-are-made-in-the-console.md)). Nothing asks for the name of a plan: only for a limit.
- A fresh database has three: Starter (10 people, 10 GiB), Business (50, 100 GiB) and Enterprise (no limit, 1 TiB), all with recording, a trial of 14 days and no price. Starter is the default. They are changed like any other.
- Changing a plan counts at once for everybody who has it, and the console says how many that are first. A limit below what somebody uses deletes and hides nothing: it only stops new people and new files.
- A plan that somebody has or had is never deleted, only retired. A payment keeps the name that the plan had.
- A plan without recording: owners can't switch it on. Where it was on, `recordingEnabled` is `false` from then on, members see the notice, and the owners get an email. What was recorded stays. So no call is held that people believe is recorded.
- The number of organizations isn't part of a plan. A super admin sets it for each customer (`maxOrganizations`).
- The date decides, on every request. No job switches anything off. Paid: 14 more days with a reminder for owners and admins, then read-only. Trial or cancelled: read-only at once.
- Read-only refuses every change with `403 SUBSCRIPTION_ENDED`: everything that isn't `GET`, `MESSAGE_SEND` and `CALL_START`. These still work: logging in and out, one's own profile, password, sessions and second step, receipts, notifications, loading and playing what is there, the export, deleting, leaving, and switching recording off. A call that goes on isn't cut off.
- Members are counted in the transaction that adds one. Open invitations don't count: who accepts one when it is full gets `PLAN_LIMIT_REACHED`.
- Storage: nobody is stopped while there is room. From 100 % on, new files are refused, and calls are still recorded. Owners and super admins get an email at 80 % and at 100 %, once each time that the line is crossed.
- Super admins get an email 30 and 7 days before the end, the owners 7 days before.
- A payment is an amount in the smallest unit, with its currency. Nothing is worked out from it: `months` extends the time.

### customers

- Deleting closes all organizations at once and logs everybody out. For 30 days it can come back; then a job erases everything, and the recordings with it. Email addresses are free again only after that.
- One that an owner deleted, or that was suspended, stays so when the customer comes back.
- A super admin can rename an organization, as before. Its members see the new name with their next request.
- A super admin doesn't see or change the settings of an organization: they belong to its owner (lead, comparison of 2027-01-01).
- The overview has totals of the whole platform: people online, and messages of the last 24 hours, as before. Never a number of one organization, conversation or person.

## 3. What was decided, and why

| #   | Decision                                                                                                                                                  | Why                                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | History goes by `number`, not by `cursor`                                                                                                                 | Numbers have no gaps. An app sees from them what it lacks between two parts, and can load exactly that. A cursor only knows "further"                  |
| 2   | One `listChanges` for all conversations, with an opaque cursor for 7 days                                                                                 | The old apps asked once for each open conversation, by time. Two changes in the same millisecond, or a slow transaction, could be missed               |
| 3   | `Person` (name, handle, picture) is in every answer that names somebody                                                                                   | No app asks for names one by one. A stored name may be old until the next answer                                                                       |
| 4   | The members aren't in a conversation. It has `deliveredToAllNumber` and `readByAllNumber` instead                                                         | A list of 50 groups with 200 members each had 10,000 entries. The ticks of a message need only the lowest number                                       |
| 5   | Over the live connection only what must be quick or belongs to it: sending, receipts, typing, poke, the start and the signals of a call. The rest is HTTP | One way for one thing: half the tests. `sendMessage`, `updateReceipt`, `startCall` and `rejectCall` have both, for a phone without a connection        |
| 6   | A member is addressed by `userId`, without a second ID                                                                                                    | Conversations, presence and calls know only the person                                                                                                 |
| 7   | An answer is `ok: true`, or `ok: false` with a `Problem`                                                                                                  | The apps show errors of both ways with the same code                                                                                                   |
| 8   | A message takes only a `READY` file                                                                                                                       | Nobody gets a file before it is checked (SEC-IO-05e). The app shows its own message as "being checked", and sends it after `FILE_CHECKED`              |
| 9   | The picture belongs to the profile in one organization, as handle and bio do                                                                              | A file belongs to one organization, and the database keeps organizations apart. Who is in two sets it twice. The move of the data copies it            |
| 10  | `.doc`, `.xls` and `.ppt` are no longer taken                                                                                                             | SEC-IO-05b: they hide macros. Old ones that are stored stay                                                                                            |
| 11  | Files come from the storage by a link. `getFileContent` is a fixed address that leads to a new link                                                       | Pictures fit into `src`, and the API doesn't send files. Sound and video that the guide lists as "saved" play in a player, and aren't opened as a page |
| 12  | `CALL_START` makes the call, `CALL_OFFER` lets it ring                                                                                                    | The app must know the route before it makes an offer. The old one had no ID for a direct call at that moment                                           |
| 13  | A recording has its own ID                                                                                                                                | The ID of a call is in a message that every member sees. It must not lead to a recording                                                               |
| 14  | A full plan is `403 PLAN_LIMIT_REACHED` with `planLimit`, the same for storage and for members                                                            | PAY-PLAN-04. DEP-FILE-13d says `422`. Decided with plan question 18, on 2026-12-31                                                                     |
| 15  | No room on the server is `503 RECORDING_SPACE_FULL`, apart from `RECORDING_UNAVAILABLE`                                                                   | It passes when somebody makes room, and support must know which of both it is                                                                          |

## 4. Open questions

| #   | Question                                                                                                      | Suggestion                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 1   | An owner can require a second step at the login (plan question 9). Where is the switch?                       | `secondStepRequired` in `OrganizationSettings`. In the contract since 2027-01-01                         |
| 2   | What does an app get while an organization is read-only, 14 days after the end of its plan (plan question 6)? | `403 SUBSCRIPTION_ENDED`. What still works is in "subscriptions" above. In the contract since 2027-01-01 |
| 3   | Must a new name or picture of a person be told to everybody at once?                                          | No: it comes with the next answer, as today                                                              |
| 4   | Should the export have the files too?                                                                         | Not now, as today: it names them. A customer who leaves may ask for them                                 |
