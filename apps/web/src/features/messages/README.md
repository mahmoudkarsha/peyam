# Messages

The history of a conversation and writing into it, and the live connection that brings it all.

## Responsibilities

- History in both directions, days, groups of messages, quotes, editing, deleting, typing, poke, calls as lines.
- Sending with its states: waiting, sent, delivered, read; files with their upload, virus check and refusal.
- Working without a connection: what is written waits in the browser and goes out once.
- A new message while the page is behind other windows is also shown as a notification (`notifications`), until the conversation is
  read. Of calls, only a missed one.
- The session: opening the live connection, taking over what arrives, catching up with `listChanges`.

Not responsible for: the list and the members (conversations), recording and playing sound (voice-notes), calls.

## Public API

| Name                   | Purpose                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| `ChatSession`          | Route around the pages of an organization: the store and the session |
| `ForgetsOtherPeople`   | Route around everything: deletes the store at logout and new login   |
| `loadConversationPage` | Loader of `/chats/:conversationId`                                   |

## Business rules

1. A message has a `clientMessageId` from the moment it is written; it is sent until the server has stored it once.
2. What waits goes out in the order of writing. A file that is uploaded or checked holds back nobody.
3. A passing failure is tried again; a "no" of the server stays, with "try again" and "discard".
4. The store is deleted at the logout, when another person signs in, and when the server ends the login.

## Data

In IndexedDB (`shared/live/local-store.ts`): the last 200 messages of each opened conversation, what waits, drafts.

Personal data: messages and files, in the browser of the person. Never in logs or error reports.

## Dependencies

authentication, conversations, notifications, voice-notes.
