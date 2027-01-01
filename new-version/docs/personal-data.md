# Personal Data

## What we hold

So far. Every feature that stores something about people adds its row.

| Data                           | Fields                                                                         | Feature                                   | Why                                                          | Kept for                                                                                                          | Stored in                                         |
| ------------------------------ | ------------------------------------------------------------------------------ | ----------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Account                        | Name, email, language                                                          | `shared/authentication`                   | To log in, to write to them, to show who is who              | Until the account is deleted                                                                                      | `users`                                           |
| Ways to log in                 | Hash of the password, second factor                                            | `shared/authentication`                   | To log in                                                    | Until the account is deleted                                                                                      | `accounts`, `two_factors`                         |
| Logins                         | Client address, browser                                                        | `shared/authentication`                   | So that people see where they are logged in                  | Until they log out. Old ones aren't deleted by themselves yet                                                     | `sessions`                                        |
| Membership                     | User ID, role                                                                  | `shared/authentication`                   | To know who may do what                                      | Until they leave, or the organization is removed                                                                  | `members`                                         |
| Account invitations            | Email, language, and who invited                                               | `authentication/registration`             | To let somebody create an account                            | Until somebody deletes them by hand                                                                               | `authentication.account_invitations`              |
| Invitations to an organization | Email, language, role, and who invited                                         | `authentication/organization-invitations` | To let somebody join                                         | 30 days after it was accepted, revoked or ended                                                                   | `invitations`                                     |
| Member profiles                | Handle, text about oneself, which notice about recording was confirmed         | `organizations/member-profiles`           | So that colleagues find each other, and to know who was told | Until they leave, or the organization is removed                                                                  | `organizations.member_profiles`                   |
| Calls                          | Who called whom, when, and with which login                                    | `calls/calls`                             | To hold a call, and to end it                                | A day after the call                                                                                              | `calls.calls` and its participants                |
| Signals of a direct call       | Client addresses of both sides                                                 | `calls/calls`                             | To connect the two                                           | About a minute                                                                                                    | `calls:*` in `redis-store`                        |
| Recordings                     | Voices, pictures, and who was in the call                                      | `calls/recordings`                        | The owners of an organization want to keep its calls         | As long as the organization says, or until it is deleted                                                          | `calls.recordings`, the storage                   |
| Who opened a recording         | User ID, what they did, when                                                   | `calls/recordings`                        | So that owners see who listened                              | Until the organization is removed                                                                                 | `calls.recording_accesses`                        |
| Conversations                  | Who is in which one since when, their role, and how far they have read         | `chat/conversations`                      | To show people their conversations, and what is unread       | Until they leave it, or it or the organization is removed                                                         | `chat.conversations`, `chat.conversation_members` |
| Left conversations             | User ID, conversation ID                                                       | `chat/conversations`                      | So that devices that were offline remove it                  | 8 days                                                                                                            | `chat.conversation_removals`                      |
| Messages                       | Text, who wrote it and when, what it answers, and about a call how long it was | `chat/messages`                           | What people write to each other                              | Until somebody deletes it, or the conversation or the organization is removed. They stay when their writer leaves | `chat.messages`                                   |
| Files                          | Name, content, who uploaded it, and small pictures of photos                   | `chat/files`                              | To send files, and for pictures of people and groups         | Until nothing uses them any more, one that was never used for a day, or until the organization is erased          |
| Owner of a customer            | User ID                                                                        | `organizations/customers`                 | To know who a customer is                                    | Until the account is deleted                                                                                      | `customers`                                       |
| Payments                       | Which super admin recorded it, and a note                                      | `organizations/subscriptions`             | To know who paid until when                                  | Until the customer is erased. The payment stays, with the name of the customer only                               |
| Deleted accounts               | User ID, date                                                                  | The script `delete-account`               | To delete them again after a backup is brought back          | Without end                                                                                                       | `authentication.erasures`                         |
| What was changed               | User ID, address (IP), and the change                                          | `shared/audit`                            | To answer who did something                                  | Without end                                                                                                       | `audit_log`                                       |
| Security events                | Client address, and a key that stands for the account                          | The backend, the gateway                  | To find attacks                                              | As long as the logs                                                                                               | The logs                                          |

An organization that is deleted is switched off at once, and removed 30 days later, so that a deletion can be undone ([TENANT-07b](guide/choices/multitenancy/index.md)). Nobody can use it in that time.

**Calls** ([ADR 0005](adr/0005-calls-with-livekit-and-coturn.md)). The media server and the relay store nothing. They see the client addresses of the people in a call while it lasts, and write
none of them into a log. A browser asks only our own server for its address, never one of Google or somebody else.

**Recordings** belong to the organization, and the product gives nobody of the platform a way to them ([ADR 0006](adr/0006-recordings-belong-to-the-organization.md)). They are files in the storage, not encrypted, below `recordings/`. So whoever has the server
itself, or its backups with their password, has the recordings too. Who that is stands in [infra/README.md](../infra/README.md#who-can-read-recordings), and the privacy page has to say it.

## Third parties

| Service         | Receives               | Why                 | Stored in (region)             | How to erase a person          |
| --------------- | ---------------------- | ------------------- | ------------------------------ | ------------------------------ |
| The mail server | Email address, message | Emails of the login | Written down before going live | Written down before going live |

## When data leaks

The person who decides, and the authority to tell, are written down before going live ([SEC-PII-09](guide/rules/security/personal-data.md)).

## Encrypted fields

The secret of the second factor and its recovery codes, by Better Auth. The password of the mail server, with `PII_KEYS`.

## Retention jobs

`delete-old-messages`, every hour: messages that were sent or received ([message-cleaner.ts](../apps/api/src/shared/jobs/message-cleaner.ts)). `purge-deleted-data`, every minute: organizations that were deleted 30 days ago, and what is left of them ([data-deletion](../apps/api/src/contexts/organizations/features/data-deletion/README.md)).

## When a person asks

An operator deletes an account with `delete-account` ([the commands](../apps/api/README.md#commands-for-an-operator)). The only owner of an organization has to hand it over or delete it first. There is no `export-person` (SEC-PII-06) yet, and nobody can delete their own account yet.
