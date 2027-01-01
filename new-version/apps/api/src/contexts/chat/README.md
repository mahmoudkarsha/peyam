# chat

What the people of an organization write and show to each other.

Level 3: it may ask `organizations` and `authentication`. `calls` and `operations` may ask it ([the levels](../../../docs/architecture.md#context-map)).

## Glossary

| Word         | What it means here                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Conversation | Where messages are written: a direct one between two people, a group, or a channel, in which only admins write                            |
| Number       | The place of a message in its conversation: 1, 2, 3, without a gap. A deleted message keeps its number                                    |
| Joined       | The number of the newest message when somebody came into a conversation. Nothing up to it ever reaches them                               |
| Receipt      | Up to which number somebody's devices have the messages (delivered), and up to which number they have read them                           |
| Change       | Anything in a conversation that an app must know to show it as it is now: a new or changed message, a receipt, a name                     |
| Removal      | The note that somebody is no longer in a conversation, for their devices that were offline                                                |
| File         | Something that a person uploaded: for a message, or as a picture. A recording of a call is never a file                                   |
| Room         | How much an organization can still store                                                                                                  |
| Online       | Somebody has the app open on at least one device: from the first live connection until the last one ends, or a minute after it went quiet |
| Last seen    | When the last connection of somebody ended                                                                                                |

## Features

- [conversations](features/conversations/README.md): direct conversations, groups and channels, and who is in them.
- [messages](features/messages/README.md): writing, editing, deleting, reading, and how far everybody is.
- [changes](features/changes/README.md): what an app missed while it was away.
- [past-calls](features/past-calls/README.md): the calls that are over, from their messages.
- [file-access](features/file-access/README.md): who may see a file because of the chat.
- [export](features/export/README.md): everything of an organization, for its owner.
- [files](features/files/README.md): uploads, the check for viruses, who may see a file, and how much an organization stores.
- [presence](features/presence/README.md): who is online, and who was here when.
- [notifications](features/notifications/README.md): tells people who aren't looking, in their browser and on their phone.
- [overview](features/overview/README.md): the numbers of an organization, for owners and admins.
- [organization-export](features/organization-export/README.md): the file with everything of an organization, for its owners.

## What other modules give and take

| Module              | How they meet                                                                                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The live connection | `ChatLive` (`shared/chat-live.ts`) tells people and conversations, and lets people in and out. `ConversationRooms` says of which conversations a new connection hears, and `MessageHandler` takes what clients send |
| Files               | Messages and pictures call `FileUses.take`. When one ends, `UnusedFiles.release` gives its files free, unless something else in the chat has them                                                                   |
| Files               | They ask `ChatFileReader.maySee` who sees a file because of the chat                                                                                                                                                |
| Calls               | They call `CallMessages.write` after a call, and `CallMessages.markRecorded` when its recording is there                                                                                                            |
| Calls               | They listen to `ConversationLeft` and `ConversationDeleted`, and ask `ConversationAccess` who is in a conversation                                                                                                  |
| Notifications       | They listen to `MessageSent` (only IDs), and ask `MessageNotices.of` what to say and `MessageNotices.recipients` whom to tell                                                                                       |
| Calls, for phones   | They call `CallNotifications.ring`, `stopRinging` and `tellStarted` in their transaction. Without the settings of Firebase, nothing happens                                                                         |
| Export              | It reads `ChatExport.conversations` and `ChatExport.messages`, part by part                                                                                                                                         |
| Erasing an account  | Nothing to do: the chat keeps IDs and no names. A person who isn't there any more has the name `""`, and the apps show their own text                                                                               |
| Organizations       | `ChatDataOwner` removes everything of a deleted organization. `MemberLeft` takes somebody out of their groups                                                                                                       |

The text of a message is in no event, no job, no log and no audit entry. Whoever needs it asks for it with the ID.
