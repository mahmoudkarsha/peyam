# Conversations

The list of chats and everything about one conversation.

## Responsibilities

- The list with search, unread counts, pictures and who is online
- New direct conversations, groups and channels
- Members, roles, picture, leaving and deleting
- Saving every message of a conversation as a JSON file
- Switching off what the API refuses once the plan of the organization has ended
- Saying pokes and refused files on any screen

Not responsible for:

- The messages (`ui/messages`)
- The saved people (`ui/contacts`)

## Public API

| Name                                                              | Kind    | Purpose                              |
| ----------------------------------------------------------------- | ------- | ------------------------------------ |
| `ConversationsScreen`, `ConversationInfoScreen`, `NewGroupScreen` | screens | Used by the router                   |
| `ChatNoticeListener`                                              | widget  | Around the signed-in part of the app |

## Business rules

1. Only an admin of a group or channel manages it.
2. Others are found only by their whole handle.

## Data

Conversations and members from `data/repositories/chat`.

Personal data: Names, handles, pictures and presence of members of the organization (SEC-PII-02).

## Dependencies

`data/repositories/chat` and `media`.
