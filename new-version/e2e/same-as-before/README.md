# The same as before

Tests that say what the old version of the product does. The same files, unchanged, must pass on the new version
(ADR 0001, `docs/guide/choices/adopting/tests-first.md`). They use no browser. All of them take three to five minutes: about a minute of that is waiting for a ringing call
(45 seconds) and for the old version to give up starting a recording (15 seconds each, four at a time).

## Run them

From the root of the repo, in Git Bash. Needs Node 22+, pnpm, Docker and openssl.

```bash
export MSYS_NO_PATHCONV=1
bash new-version/e2e/same-as-before/old-stack/start.sh
(cd new-version && CI=true pnpm install --ignore-scripts)
(cd new-version/e2e && PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright test -c same-as-before/playwright.config.ts)
bash new-version/e2e/same-as-before/old-stack/stop.sh
```

`start.sh` is safe to run again. The first time it installs and builds the old version, and writes a `.env` in the
root of the repo from `.env.example`, with random secrets and only addresses of this computer. Logs of the two APIs
and the worker are in `.run/`.

By hand, when the containers exist already:

```bash
docker start peyam-old-mongo peyam-old-redis peyam-old-s3 peyam-old-mailpit peyam-old-livekit
cd apps/server
NODE_EXTRA_CA_CERTS=<repo>/new-version/e2e/same-as-before/.certs/cert.pem PORT=3310 node dist/main.js
NODE_EXTRA_CA_CERTS=<repo>/new-version/e2e/same-as-before/.certs/cert.pem PORT=3311 node dist/main.js
NODE_EXTRA_CA_CERTS=<repo>/new-version/e2e/same-as-before/.certs/cert.pem node dist/worker.js
```

| What                      | Port on this computer |
| ------------------------- | --------------------- |
| The two copies of the API | 3310, 3311            |
| MongoDB, Redis, S3        | 27317, 6479, 8433     |
| Mailpit: mail, web        | 1325, 8325            |
| LiveKit                   | 7980, 7981, 7982/udp  |

No recorder (LiveKit Egress) and no coturn run. The API is told that there is a recorder (`EGRESS_ENABLED=true`), so
that recording can be switched on; starting it then fails, which is what one test is about.

## The language

| File                                                   | What it is                                                                               |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `support/world.ts`                                     | What people, the operator, the media server and push services can do. No name of any API |
| `support/answers.ts`                                   | The shapes of the answers. Tests compare them whole                                      |
| `support/fixtures.ts`                                  | Gives every test a `world`, with the driver named by `E2E_VERSION` (`old` if unset)      |
| `support/old-version.ts`, `support/old/`               | The driver of the old version. Deleted with it                                           |
| `support/mailpit.ts`, `livekit.ts`, `push-receiver.ts` | Stand-ins for the outside. Both versions use them                                        |

A test reads like this: `const device = await member.connect()`, `await owner.createGroup("Team", [member.id])`,
`await device.hears("conversation")`. Each test makes its own organization, so tests don't disturb each other.

- What is refused throws `Refused` with a word from `Why`. A crash (500) is not a refusal. Where the old version
  refuses with a crash, the test asks only that it fails and that nothing changed.
- A device keeps everything that it was told. `hears` takes the next one that fits; `hearsNothing` waits and fails
  when something is there.
- Live messages without an answer (typing, receipts, hang up) resolve after a short pause.

## Write the second driver

1. Write `support/new-version.ts` with `export const newVersion = (): World`, and add it to `DRIVERS` in
   `support/fixtures.ts`. Run with `E2E_VERSION=new`.
2. Only rename and rearrange. Never compute a value, fill in a missing one or sort away a difference. The old driver
   sorts only lists whose order means nothing (the people of a call).
3. Translate every error code into a word of `Why`. A new code that fits none is a difference to decide, not to hide.
4. `world.organization()` returns an owner who is signed in, `world.member()` an invited and registered member.
5. `Operator`, `MediaServer`, `PushReceiver`, `daysPassFor` and `email` are part of the driver too. For the recorder,
   the old driver learns from the database where the video belongs and puts it there (`old/backstage.ts`); it also
   makes a recording older there and starts the daily job. The new driver does the same with the new version.
6. Secrets and addresses of the new stack come from its own `.env`, never a real one.

Things that the old driver does and a new one must think about:

- People are spread over the two copies of the API, so live messages cross them. `start.sh` of the new version needs
  two copies too.
- Every person sends an address of their own as `x-forwarded-for`, as their computer behind a proxy would. The old
  version allows 30 looks at invitations a minute from one address, and all tests run on one computer. The new one
  doesn't trust that header from anybody: its test stack then needs another way (a proxy that it trusts).
- The push receiver speaks HTTPS with a certificate of its own, so the new worker must get `NODE_EXTRA_CA_CERTS` too.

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
