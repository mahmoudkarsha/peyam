# e2e

Tests of the whole project: people in a real browser, against the images that go to a server.

## Usage

```sh
scripts/build.sh               # the images of the current commit
scripts/e2e.sh calls e2e       # starts the stack, runs the tests, stops the stack
```

While you write a test, leave the stack running:

```sh
scripts/up.sh calls e2e
pnpm --dir e2e exec playwright test chats.test.ts
scripts/down.sh
```

`calls` is the media server. `e2e` is [compose.e2e.yml](../infra/docker/compose.e2e.yml), which says what differs from `scripts/up.sh`: no ClamAV, a stand-in for the recorder, and a gateway that believes the address a caller names.

## What is where

| File                             | What it shows                                                                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `customers.test.ts`              | A customer is made in the console, comes in, is deleted and comes back                                                                                    |
| `chats.test.ts`                  | An invitation by email, messages, answers, files, what was read                                                                                           |
| `calls.test.ts`                  | A call between two people, and one of a group through the media server                                                                                    |
| `plan.test.ts`                   | The paid time is over                                                                                                                                     |
| `second-step.test.ts`            | An owner asks everybody for a second step                                                                                                                 |
| `recordings-stay-closed.test.ts` | [ADR 0006](../docs/adr/0006-recordings-belong-to-the-organization.md): a super admin asks every address of the contract, and finds nothing of a recording |
| `containers.test.ts`             | The websites reach no database and no storage, and the key of the recorder only writes recordings                                                         |
| `language.test.ts`               | The language of a first visit                                                                                                                             |
| `accessibility.test.ts`          | The main pages, with axe                                                                                                                                  |
| `support/test.ts`                | Playwright's `test` with people: `office` is a customer with an owner and a member, each in front of a browser, and `platform` is a super admin           |
| `recorder/`                      | The stand-in for LiveKit Egress. It runs in the stack                                                                                                     |
| `same-as-before/`                | The tests for both versions, until the move is done                                                                                                       |

## Rules

- Each test makes its own people, and each person has an internet address of their own (`support/people.ts`). So the limits of the login stay on, and tests don't use up each other's.
- A new address in `contracts/openapi.yaml` is tried by `recordings-stay-closed.test.ts` without a change. When it answers a super admin about themselves only, it gets a line in `ABOUT_ONESELF`.
