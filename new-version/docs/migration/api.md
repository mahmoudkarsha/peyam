# Migration of api

From `apps/server` and `packages/shared` to `apps/api`. The old server has 58 endpoints and one live connection.

## Modules

The box "Tests pass on the old version" is about the tests in `e2e/same-as-before/` ([ADR 0001](../adr/0001-new-contract-and-database.md)). "Lines" is the size of the old code.

On 2027-01-01 all 162 tests ran on the new version: 121 passed, and 41 ended in a difference that is decided. Each one is in `e2e/same-as-before/support/new/decided.ts` with the reason and the place that says so. The old version passes all of them.

| Module                            | Old code in `apps/server/src/`                                          | Lines | New code in `apps/api/src/contexts/`                                   | Needs                    | Tests pass on the old version | Moved, the same tests pass |
| --------------------------------- | ----------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------- | ------------------------ | ----------------------------- | -------------------------- |
| health, settings, logging, errors | `common`, `config`, `infra`                                             | 900   | `shared`                                                               | –                        | [x]                           | [x]                        |
| login, invitations, own account   | `auth`, `orgs/invitations.controller.ts`, `orgs/me.controller.ts`       | 1,100 | `authentication`                                                       | health                   | [x]                           | [x]                        |
| organization, members, settings   | `orgs`                                                                  | 900   | `organizations/organization-settings`, `organizations/member-profiles` | login                    | [x]                           | [x]                        |
| customers and platform            | `platform`                                                              | 400   | `operations`                                                           | organization             | [x]                           | [x]                        |
| live connection, presence         | `realtime`, `presence`                                                  | 800   | `shared/live`, `chat/presence`                                         | organization             | [x]                           | [x]                        |
| conversations                     | `conversations/conversations.service.ts`, `conversations.controller.ts` | 900   | `chat/conversations`                                                   | live connection          | [x]                           | [x]                        |
| files                             | `files`                                                                 | 500   | `chat/files`                                                           | conversations            | [x]                           | [x]                        |
| messages, receipts, typing        | `conversations/messages.service.ts`                                     | 700   | `chat/messages`                                                        | files                    | [x]                           | [x]                        |
| push and email notifications      | `push`, `infra` (mail)                                                  | 500   | `chat/notifications`                                                   | messages                 | [x]                           | [x]                        |
| calls between two people          | `calls/calls.service.ts`, `calls/p2p-calls.service.ts`                  | 900   | `calls/direct-calls`                                                   | messages                 | [x]                           | [x]                        |
| group calls                       | `calls/sfu-calls.service.ts`, `calls/livekit`                           | 900   | `calls/group-calls`                                                    | calls between two people | [x]                           | [x]                        |
| recordings                        | `calls/recordings*`, `calls/recording-settings*`                        | 600   | `calls/recordings`                                                     | group calls              | [x]                           | [x]                        |
| export, statistics, erasing       | `orgs`, `worker`                                                        | 300   | `organizations/data-deletion` and each area                            | recordings               | [x]                           | [x]                        |

## Good to know

### What must still hold

| Subject                 | Rule                                                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A message               | Sent twice with the same ID, it is there once. Each has a number, without gaps, in its conversation. Only admins write in a channel. At most 10,000 characters                |
| Changing it             | Only the sender edits text. The sender and the admins of the group delete                                                                                                     |
| Receipts                | They only go up. In a conversation with more than 256 people, only the own devices hear of them                                                                               |
| A new member of a group | Sees only what comes after they joined                                                                                                                                        |
| The last admin leaves   | The oldest member becomes admin. When the last member leaves, the group is deleted                                                                                            |
| Presence                | Ends 60 seconds after the last sign of life, also when a copy of the API dies                                                                                                 |
| A call                  | One for each person and each conversation. Rings for 45 seconds, and in a group of more than 16 it doesn't ring. One shared screen at a time. Who was removed waits 5 minutes |
| The way of a call       | Recorded, or a group: through the media server. Otherwise from one to the other                                                                                               |
| Recording               | Everybody in the organization is told before, and sees a notice until they confirmed it. When it fails, the owners hear of it                                                 |
| Files                   | Their first bytes say what they are, not their name. Only the uploader and the members of the conversation get them. A recording is never a file of a conversation            |
| Leaving an organization | Ends the live connections and the call, and removes the person from every group                                                                                               |

### Old tests

`test/e2e.test.ts`, `test/calls.test.ts` and the unit tests next to the code. Every case has a counterpart, or a line here that says why not:

- **The phone app lets somebody type the address of the server** (`normalizeServerUrl`): the address is built into the new app, one for each environment.
- **A new organization's first owner gets a link to set a password**: the owner gets an invitation or a temporary password (plan, question 5).
