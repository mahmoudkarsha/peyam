# Customer organizations

What super admins see and do about the organizations and the people of the platform.

## Responsibilities

- The list and the details of organizations, their name, and their suspension.
- People: list, ban, sign out.
- The overview numbers.

Not responsible for: customers and switches ([customers](../customers/README.md)), failed jobs ([jobs-and-reports](../jobs-and-reports/README.md)), ending the work of a suspended organization or of a banned person (each area does its own).

## Public API

None.

## Business rules

1. Only super admins, each function with its own permission (`customerOrganization:read/update/suspend`, `platformUser:read/ban/signOut`, `platformOverview:read`).
2. Organizations are listed newest first and searched by a part of name or slug, with the number of members. No sign in a search is a wildcard.
3. Details have the members (oldest first) and the suspension. A super admin sees nothing that is in the organization: no conversation, file or recording, and no number of them ([ADR 0006](../../../../../../../docs/adr/0006-recordings-belong-to-the-organization.md)).
4. Reading the details is written to the audit log before the answer, once per super admin and organization within an hour. When that can't be checked, it is written; when it can't be written, there is no answer.
5. Suspending needs a reason (1 to 1,000 characters). Everybody gets `ORGANIZATION_SUSPENDED` from the next request.
6. Lifting a suspension starts nothing again.
7. People are listed newest first and searched by a part of the email address.
8. A banned person is out everywhere at once, for a time or for good. Lifting it lets them log in again.
9. Nobody bans themselves (`PLATFORM_USER_SELF_BAN`). Of two super admins who ban each other at the same moment, one gets through. So one always stays.
10. Signing somebody out ends all their sessions. They can log in again.
11. Nobody signs in as somebody else, and support can't remove a second factor.
12. The overview: organizations, people, who is online now, messages of the last 24 hours, and the queues. Each is one total of the whole platform, never a number of one organization, conversation or person. When Redis is down it says so, lists no queues, and nobody knows who is online.
13. Renaming needs 1 to 120 characters. Members see the new name with their next request; the slug stays. Of two at the same moment, the later one waits, and its entry has the name before.
14. Audit: `organization.renamed`, `organization.suspended`, `organization.unsuspended`, `organization.viewed`, `user.banned`, `user.unbanned`, `user.signed-out`.

## Data

None of its own.

Personal data: shows names and addresses of people, to support them; stores nothing.

## Dependencies

- `organizations`: `OrganizationsOfPlatform`, which writes the entry of a new name, and `OrganizationSuspensions`, which writes those of a suspension.
- `chat`: `MessageTotals`, one sum.
- `shared/live`: how many people are online.
- `authentication`: `PlatformAccounts`. It tells the other areas about a ban with `AccountBlocked`.
- Redis: the numbers of the queues.
