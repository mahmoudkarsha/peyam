# Neighbours

What calls and recordings ask of others, each behind one small class.

## Responsibilities

- Saying what a call needs to know about conversations, people, memberships and settings.
- Telling connected clients something, and hearing what they send.

Not responsible for: any rule of a call.

**Still missing:** the code of other branches. Until it is here, these have a stand-in called "unconnected", and no call can start (`CONVERSATION_NOT_FOUND`).

| Class                            | Stand-in does                        | What takes its place                                         |
| -------------------------------- | ------------------------------------ | ------------------------------------------------------------ |
| `CallConversations`              | Knows no conversation                | The area `chat`                                              |
| `CallMessages`                   | Writes nothing                       | The area `chat`: one message for each call                   |
| `CallPeople`                     | Knows nobody, so names are empty     | `People` of the area `organizations`                         |
| `CallClients`                    | Tells nobody, says "still connected" | `LiveSender` and `LiveConnections` in `shared/live`          |
| `CallClientMessages` (`shared/`) | Hears nobody, and counts the limits  | `LiveMessages`, `LiveLimits` and `LiveConnections.whenEnded` |

## Public API

| Name                | Kind | Purpose                                                                                                      |
| ------------------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| `CallConversations` | Port | Who is in a conversation, and who its admins are                                                             |
| `CallMessages`      | Port | The message that stays of a call, and its mark "recorded"                                                    |
| `CallPeople`        | Port | Names and pictures                                                                                           |
| `CallPolicies`      | Port | What the organization allows. "May this organization record?" is asked only here: a plan can say no here too |
| `CallMembers`       | Port | Owners, admins, addresses for emails, and who lost the right to be here                                      |
| `CallClients`       | Port | Tells people, a conversation, an organization or one connection                                              |

## Data

Reads the tables of the login (`users`, `members`, `sessions`, `organizations`). It has none of its own.

## Dependencies

- `organizations`: the settings of the organization.
