# Getting started

Every command runs in bash (on Windows: Git Bash or WSL), in the root of this folder.

## Prerequisites

| Tool                | Version | Pinned in                          | Install                                                            |
| ------------------- | ------- | ---------------------------------- | ------------------------------------------------------------------ |
| Node.js             | 24.24.0 | `.nvmrc`                           | [nodejs.org](https://nodejs.org/), or `nvm install`                |
| pnpm                | 10.28.0 | `packageManager` in `package.json` | `corepack enable`                                                  |
| Docker with Compose | 29      | Not pinned                         | [docs.docker.com](https://docs.docker.com/get-started/get-docker/) |

## Setup

1. Install the packages. This also sets up the git hooks:

   ```bash
   corepack enable
   pnpm install
   ```

2. Start the local services. The first time, it makes `.env` from `.env.example`. At the end it shows their addresses.

   ```bash
   scripts/dev-up.sh
   ```

3. Build once, so that the shared packages exist, then make the tables and the example data.

   ```bash
   pnpm build
   scripts/with-env.sh --owner api pnpm --dir apps/api migrate
   scripts/seed.sh api
   ```

The example data has the users `super-admin@example.test`, `owner@example.test`, `admin@example.test` and `member@example.test`. Their password is in [seed-data.ts](../apps/api/src/db/seed-data.ts).

## Run

```bash
scripts/with-env.sh api pnpm --dir apps/api dev
pnpm --dir apps/web dev
pnpm --dir apps/operations-console dev
```

| App                | URL                                                  | Own commands                                                              |
| ------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------- |
| api                | [localhost:3000](http://localhost:3000/health/ready) | [apps/api/README.md](../apps/api/README.md)                               |
| web                | [localhost:5173](http://localhost:5173)              | [apps/web/README.md](../apps/web/README.md)                               |
| operations-console | [localhost:5174](http://localhost:5174)              | [apps/operations-console/README.md](../apps/operations-console/README.md) |
| mobile             | on a phone or an emulator                            | [apps/mobile/README.md](../apps/mobile/README.md)                         |

### Calls

The media server, the relay and recording are off. `.env` says how to switch each on, and `scripts/dev-up.sh` then starts it ([more](../infra/README.md#switches)).

### The first super admin

The example data has one. In a database without it, and on a server, this prints a link that works for one hour. Open it, and choose a password ([OPS-SETUP-01](guide/choices/operations-console/setup.md)):

```bash
scripts/with-env.sh api node apps/api/dist/scripts/create-super-admin.js --email somebody@example.test
```

Then log in to the operations console, and switch the second step on under your account: scan the code with an authenticator app, and log in again with both. Without it a super admin reaches nothing. The super admin of the example data has one already ([its key](../apps/api/README.md#local-development)).

`remove-super-admin` takes the role away again ([all commands](../apps/api/README.md#commands-for-an-operator)).

Nobody can sign up in a new installation. A super admin invites people, makes customers, or switches the sign-up on.

## Test

```bash
pnpm lint            # type check, linter and import rules
pnpm test            # unit and integration tests. Docker must run
scripts/verify.sh    # every check. Run it before a push to main: Jenkins runs no tests
```

## Troubleshooting

| Symptom                                                | Fix                                                |
| ------------------------------------------------------ | -------------------------------------------------- |
| `Cannot find module '@newstarters/talk-authorization'` | `pnpm build`: the shared packages aren't built yet |
