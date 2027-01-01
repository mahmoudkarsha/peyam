# Neighbours

What calls and recordings ask of others, each behind one small class.

## Responsibilities

- Saying what a call needs to know about conversations, people, memberships and settings.
- Telling the area `chat` what stays of a call, and how much a recording takes.
- Telling connected clients something, and waking the phones of others.

Not responsible for: any rule of a call; what clients send (`calls`, from `shared/live`).

## Public API

| Name                | Kind | Purpose                                                                                       | Who answers                                                                                         |
| ------------------- | ---- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `CallConversations` | Port | Who is in a conversation, and who its admins are                                              | `ConversationAccess` of `chat`                                                                      |
| `CallMessages`      | Port | The message that stays of a call, and its mark "recorded"                                     | `CallMessages` of `chat`                                                                            |
| `CallStorage`       | Port | Counts the bytes of a recording as those of a file                                            | `StorageRoom` of `chat`                                                                             |
| `CallAlerts`        | Port | Lets phones ring whose app is closed, ends it, and tells of a call in a large group           | `CallNotifications` of `chat`                                                                       |
| `CallPeople`        | Port | Names and pictures                                                                            | `People` of `organizations`                                                                         |
| `CallPolicies`      | Port | What the organization allows                                                                  | `OrganizationPolicies` of `organizations`                                                           |
| `CallMembers`       | Port | Owners, admins, addresses for emails, and who lost the right to be here                       | `Memberships`, `MailReaders` and `People` of `organizations`, and the check of the live connections |
| `CallClients`       | Port | Tells people, a conversation, an organization or one connection, and says whether one is open | `LiveSender` and `ConnectionRegister` in `shared/live`                                              |

## Business rules

1. "May this organization record?" is asked only in `CallPolicies`. When the plan of an organization has a say, its answer comes in there, inside `OrganizationPolicies`, and nothing here changes.
2. A direct conversation stays when one of the two leaves the organization. For a call, only who is still a member is in it, so nobody can call them any more.
3. A place in a call lasts as long as a live connection would: `ConnectionCheck` asks the same about the login as the guards of a request. So a login that changes to another organization leaves the call too.
4. When Redis is away, a connection counts as open. No call ends because nobody could ask.

## Data

None of its own.

Personal data: None. Names, pictures and addresses for emails pass through, and aren't kept.

## Dependencies

- `organizations`, `chat`, `shared/live`.
