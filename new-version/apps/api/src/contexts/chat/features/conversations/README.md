# Conversations

Where people write: direct conversations, groups and channels, and who is in them.

## Responsibilities

- Opening, changing, listing and deleting conversations.
- Their members, the roles, and leaving.
- Who may reach a conversation, for the other features of the chat.
- Taking somebody who left the organization out of their groups.

Not responsible for: what is written ([messages](../messages/README.md)).

## Public API

| Name                 | Kind    | Purpose                                                             |
| -------------------- | ------- | ------------------------------------------------------------------- |
| `ConversationAccess` | Service | Who is in a conversation, its next number, and how far everybody is |
| `ConversationViews`  | Service | Conversations as one person sees them                               |
| `ChatPeople`         | Port    | The names that are shown next to messages                           |
| `UnusedFiles`        | Service | Gives files free that no message and no conversation has any more   |

## Business rules

1. Only who is in a conversation reaches it. Everybody else gets the same 404 as for one that doesn't exist, also owners and admins of the organization.
2. Two people have one direct conversation. It has no admin and is never renamed, left or deleted.
3. Owners, admins, and members with that right make groups and channels. Whoever makes one is its admin.
4. People who aren't in the organization are left out without a word.
5. Who joins sees nothing from before: no message, no quote, no preview, and it isn't counted. Who comes back begins again.
6. Admins change the name and the picture, add and remove people, give roles, and delete. Everybody may leave.
7. A group always has an admin. When the last one leaves, whoever is in it longest becomes one. The last admin can't give the role away (`CONVERSATION_LAST_ADMIN`).
8. When the last person leaves, the group is deleted.
9. A deleted group is gone for everybody at once. A job removes its messages and frees their files.
10. Who leaves the organization leaves its groups, by a job. Direct conversations and all messages stay.
11. With more than 256 members, a job tells everybody what changed, and nobody hears how far the others are.

## Data

`chat.conversations`, `chat.conversation_members`, `chat.conversation_removals`. Each row has the transaction that changed it last (`change_xid`), for the [changes](../changes/README.md).

The audit log has `conversation.created` and `conversation.deleted`, with the type and the ID only: an owner reads the log, and mustn't learn there who talks with whom in which group.

Personal data: who is in which conversation since when, and how far they have read; kept until they leave it or it is deleted. A removal is forgotten after 8 days.

## Dependencies

- `organizations`: the names and handles of colleagues (`People`), and `MemberLeft`.
- [files](../files/README.md): the pictures of groups.
- `ChatLive` ([chat](../../README.md)).
