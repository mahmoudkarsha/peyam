# Conversations

The chats of an organization. Only the layout stands: the list, the open conversation, and both as empty states.

## Responsibilities

- The list beside the open conversation; a phone shows one of them, with an arrow back.

Not responsible for: calls (calls), and the people of the organization (administration).

## Public API

| Name                      | Kind   | Purpose                                |
| ------------------------- | ------ | -------------------------------------- |
| `loadConversationsLayout` | loader | The list and the room for the open one |
| `loadNoConversationPage`  | loader | What stands there when none is open    |
| `loadConversationPage`    | loader | One conversation                       |

## Business rules

1. A phone shows the list or the open conversation, never both. The address says which one.

## Data

None yet.

Personal data: None.

## Dependencies

None yet.
