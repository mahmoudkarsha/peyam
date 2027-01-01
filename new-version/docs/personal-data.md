# Personal Data

## What we hold

So far. Every feature that stores something about people adds its row.

| Data                           | Fields                                                                 | Feature                                   | Why                                                          | Kept for                                                      | Stored in                            |
| ------------------------------ | ---------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------ |
| Account                        | Name, email, language                                                  | `shared/authentication`                   | To log in, to write to them, to show who is who              | Until the account is deleted                                  | `users`                              |
| Ways to log in                 | Hash of the password, second factor                                    | `shared/authentication`                   | To log in                                                    | Until the account is deleted                                  | `accounts`, `two_factors`            |
| Logins                         | Client address, browser                                                | `shared/authentication`                   | So that people see where they are logged in                  | Until they log out. Old ones aren't deleted by themselves yet | `sessions`                           |
| Membership                     | User ID, role                                                          | `shared/authentication`                   | To know who may do what                                      | Until they leave, or the organization is removed              | `members`                            |
| Account invitations            | Email, language, and who invited                                       | `authentication/registration`             | To let somebody create an account                            | Until somebody deletes them by hand                           | `authentication.account_invitations` |
| Invitations to an organization | Email, language, role, and who invited                                 | `authentication/organization-invitations` | To let somebody join                                         | 30 days after it was accepted, revoked or ended               | `invitations`                        |
| Member profiles                | Handle, text about oneself, which notice about recording was confirmed | `organizations/member-profiles`           | So that colleagues find each other, and to know who was told | Until they leave, or the organization is removed              | `organizations.member_profiles`      |
| Contacts | User IDs: whose contact, and who it is | `organizations/member-profiles` | So that people find those they often write to | Until one of the two leaves, or the organization is removed | `organizations.contacts` |
| Browsers and phones with notifications | User ID, login, the address that the push service gave, the keys of the browser | `chat/notifications` | To tell somebody who isn't looking | Until the login ends, the person switches them off, or the push service says that it is gone | `chat.push_registrations` |
| Owner of a customer            | User ID                                                                | `organizations/customers`                 | To know who a customer is                                    | Until the account is deleted                                  | `customers`                          |
| Deleted accounts               | User ID, date                                                          | The script `delete-account`               | To delete them again after a backup is brought back          | Without end                                                   | `authentication.erasures`            |
| What was changed               | User ID, address (IP), and the change                                  | `shared/audit`                            | To answer who did something                                  | Without end                                                   | `audit_log`                          |
| Security events                | Client address, and a key that stands for the account                  | The backend, the gateway                  | To find attacks                                              | As long as the logs                                           | The logs                             |

An organization that is deleted is switched off at once, and removed 30 days later, so that a deletion can be undone ([TENANT-07b](guide/choices/multitenancy/index.md)). Nobody can use it in that time.

**Calls** ([ADR 0005](adr/0005-calls-with-livekit-and-coturn.md)). The media server and the relay store nothing. They see the client addresses of the people in a call while it lasts, and write
none of them into a log. A browser asks only our own server for its address, never one of Google or somebody else.

**Recordings** belong to the organization, and the product gives nobody of the platform a way to them ([ADR 0006](adr/0006-recordings-belong-to-the-organization.md)). They are files in the storage, not encrypted, below `recordings/`. So whoever has the server
itself, or its backups with their password, has the recordings too. Who that is stands in [infra/README.md](../infra/README.md#who-can-read-recordings), and the privacy page has to say it.

## Third parties

| Service         | Receives               | Why                 | Stored in (region)             | How to erase a person          |
| --------------- | ---------------------- | ------------------- | ------------------------------ | ------------------------------ |
| The mail server | Email address, message | Emails of the login | Written down before going live | Written down before going live |
| The push service of a browser (Google, Mozilla, Apple, Microsoft: the browser chooses) | The address of the browser, when a notification comes and how large it is. It can't read it: only the browser can (RFC 8291) | To tell somebody whose browser is closed | Where the browser's maker has it | It keeps a notification for an hour at most. Logging out deletes the address here |
| Firebase (Google), and Apple for iPhones | The token of the phone, and the notification **readable**: who wrote, in which conversation, up to 140 characters of the text; for a call who calls and whether it is recorded; IDs | To tell somebody whose app is closed, and to let the phone ring | Google and Apple, also outside of the EU | They keep a notification for an hour at most. Logging out deletes the token here |

Nobody gets notifications before they allow them in their browser or on their phone, and without the keys of a push service in the settings of the server there are none at all. The privacy page has to say what Firebase can read.

## When data leaks

The person who decides, and the authority to tell, are written down before going live ([SEC-PII-09](guide/rules/security/personal-data.md)).

## Encrypted fields

The secret of the second factor and its recovery codes, by Better Auth. The password of the mail server, with `PII_KEYS`.

## Retention jobs

`delete-old-messages`, every hour: messages that were sent or received ([message-cleaner.ts](../apps/api/src/shared/jobs/message-cleaner.ts)). `purge-deleted-data`, every minute: organizations that were deleted 30 days ago, and what is left of them ([data-deletion](../apps/api/src/contexts/organizations/features/data-deletion/README.md)).

`forget-ended-push-logins`, every hour: browsers and phones whose login is over ([notifications](../apps/api/src/contexts/chat/features/notifications/README.md)).

## When a person asks

An operator deletes an account with `delete-account` ([the commands](../apps/api/README.md#commands-for-an-operator)). The only owner of an organization has to hand it over or delete it first. There is no `export-person` (SEC-PII-06) yet, and nobody can delete their own account yet.
