# The same as before

Tests that say what the old version of the product did. The same files passed on both versions before this one took its place
(ADR 0001, `docs/guide/choices/adopting/tests-first.md`). The old version and its driver are at the tag `before-the-guide`. They use no browser. All of them take three to five minutes: about a minute of that is waiting for a ringing call
(45 seconds).

## The language

| File                                                   | What it is                                                                               |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `support/world.ts`                                     | What people, the operator, the media server and push services can do. No name of any API |
| `support/answers.ts`                                   | The shapes of the answers. Tests compare them whole                                      |
| `support/fixtures.ts`                                  | Gives every test a `world`                                                               |
| `support/new-version.ts`, `support/new/`               | The driver of the new version                                                            |
| `support/mailpit.ts`, `livekit.ts`, `push-receiver.ts` | Stand-ins for the outside. Both versions used them                                       |

A test reads like this: `const device = await member.connect()`, `await owner.createGroup("Team", [member.id])`,
`await device.hears("conversation")`. Each test makes its own organization, so tests don't disturb each other.

- What is refused throws `Refused` with a word from `Why`. A crash (500) is not a refusal. Where the old version
  refuses with a crash, the test asks only that it fails and that nothing changed.
- A device keeps everything that it was told. `hears` takes the next one that fits; `hearsNothing` waits and fails
  when something is there.
- Live messages without an answer (typing, receipts, hang up) resolve after a short pause.

## The driver of the new version

Its rules:

1. It only renames and rearranges. It never computes a value, fills in a missing one or sorts away a difference. What
   the new version doesn't say is `undefined` (`notSaid`), so that the test sees it. Both drivers sort only lists whose
   order means nothing (the people of a call).
2. Every error code becomes a word of `Why` (`new/refusals.ts`). A code that fits none is an error that names the code:
   a difference to decide, not to hide.
3. **What was decided to be different is in one list, [`support/new/decided.ts`](support/new/decided.ts)**: the test, the
   error that it must fail with, why, and where that was decided. Such a test counts as passed while it fails with exactly
   this error. With another error it fails, and when it passes it fails too, because it doesn't belong in the list any
   more. The run prints it with the reason, also where the runner puts an `x` before it: its count at the end is right. A
   test ends at its first difference, so what it compares after that isn't compared for the new version.
4. Where the new version has another way to the same thing, the driver takes that way: see "Other ways" in the same file.

| File in `support/new/`                          | What it has                                                                                                 |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `decided.ts`                                    | The decided differences, and the other ways                                                                 |
| `http.ts`, `refusals.ts`, `shapes.ts`           | Requests, the ways of saying no, and the names of the fields                                                |
| `account.ts`, `chat.ts`, `files.ts`, `calls.ts` | What a signed-in person does                                                                                |
| `device.ts`, `events.ts`                        | The live connection                                                                                         |
| `operator.ts`, `second-step.ts`                 | What we do, with the second step at the login                                                               |
| `media-server.ts`                               | The media server and the recorder, as the tests play them                                                   |
| `backstage.ts`                                  | The recorder's file in the storage, and days that pass: an older recording, and the daily job of the worker |

### Its stack

```bash
export MSYS_NO_PATHCONV=1
CI=true pnpm install --ignore-scripts
bash scripts/generate.sh && pnpm exec turbo run build --filter=api
bash e2e/same-as-before/new-stack/start.sh
(cd e2e && PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright test -c same-as-before/playwright.config.ts)
bash e2e/same-as-before/new-stack/stop.sh
```

`start.sh` is safe to run again. The first time it writes `new-stack/.env` from `.env.example`, with random
secrets and only addresses of this computer, and makes the operator with their second step. `stop.sh --remove` deletes
the containers, the volumes and that file too. After a new build, stop and start it: the three processes run what was built.
Logs are in `.run/new-*.log`.

| What                                               | Port on this computer |
| -------------------------------------------------- | --------------------- |
| `api`, `api-realtime`, `api-worker`                | 3410, 3411, 3412      |
| The stand-in for the recorder, in front of LiveKit | 3413                  |
| PostgreSQL, Redis, S3                              | 5532, 6579, 8533      |
| Mailpit: mail, web                                 | 1425, 8425            |
| LiveKit                                            | 6780                  |

What is not as on a server:

- **No ClamAV.** It needs more than 1 GB of memory. `FILE_SCAN=test` is the API's own stand-in: it goes through the same
  jobs and states, and finds only the EICAR test text. How the API speaks with ClamAV is tested in `apps/api/src/shared/file-scan/`.
- **One Redis** for the cache and the store.
- **The recorder is played** (`new-stack/recorder.ts`): the new version starts a call that must be recorded only when the
  recorder says yes. The old one went on without. The stand-in takes every order, and the driver says later what became of
  it: a call with video is recorded, one without fails, because the one test about a recorder that fails calls without.
- **`LIVEKIT_PUBLIC_URL`** is a name that is handed to browsers, and nobody here uses it.
- **No gateway.** The tests stand where it does: the API believes `x-forwarded-for` from an address of the same network, so
  each person has an address of their own there (from 198.18.0.0/15, which is kept for tests: a private one would count as
  one more proxy). Both roles get both kinds of work, and each names the other as its public address. So everybody's live
  connection is at another copy than their requests, and live messages cross them.
- **Push receivers** speak HTTPS with a certificate of their own, which API and worker trust by `NODE_EXTRA_CA_CERTS`.
  `ALLOW_PRIVATE_NETWORK=true` lets the worker reach them on this computer.

## Left out on purpose

Faults of the old version that no test describes as wanted:

- A file of exactly the upload limit is refused.
- A group picture can be any file, also one that isn't an image.
- When the last admin of a group is removed from the organization, the group keeps no admin.
- An admin who tries to make an owner or remove one, the only owner leaving, and a short name that is taken get a
  crash (500) instead of a refusal.
- The faults listed under "Bugs for later" in `docs/migration/plan.md`.

## What these tests don't cover

- Real media: no browser or phone sends sound or video. Muting somebody who is really in a call can't be seen.
- A recorder: the video is put in place by the tests.
- Push messages to phones (Firebase): registering a phone is covered, sending isn't.
- Presence after a copy of the API dies (60 seconds).
- Receipts in a conversation with more than 256 people.
- Turning recording on where no recorder is configured (the one stack has one configured).
- Invitations after 7 days.
- Old phone apps that can't join calls through the media server: not moved (ADR 0001).
- Signing in as somebody else, and everything with which the platform reaches recordings: removed (ADR 0006).
