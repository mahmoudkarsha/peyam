# Look, discuss, plan

Part of [Adopting the guide](index.md).

## How it works

The plan is a list that somebody who knows nothing about the project can follow. Writing it takes a day and saves weeks, because the expensive surprises come up here: a signing key that
nobody has, a table that a second program writes into, a page that nobody uses any more.

The work goes from large to small. **Parts** come first, because everything stands on them. Then the **apps**, and in each app the **modules**, beginning with those that need no other.

## ADOPT-PLAN-01 Look before anything is written

The lead agent reads the old version and runs it. It changes nothing. It finds out:

| Question | Where to look |
|---|---|
| Which apps are there, in which language, and who uses them? | Folders, deployment, the developer |
| Which modules does each one have, and which needs which? | Routes, pages, imports |
| Which data is there? Who else reads or writes it? | The database itself, not only the code. Logins of the database, other programs, reports |
| What runs without anybody asking? | Cron, queues, scheduled jobs on the server |
| What talks to the outside? | Payments, emails, webhooks that come in, addresses that others have saved |
| What is on the server and in no repo? | `.env` files, uploaded files, settings of the web server |
| What do the tests cover today? | Run them. Then compare with the list of modules, not with a percentage |
| What isn't used any more? | Logs of the last 30 days. It isn't moved, once the developer agrees |

- **ADOPT-PLAN-01a** The old version MUST run on the developer's computer first. Without that, nobody can compare anything.
- **ADOPT-PLAN-01b** Values of secrets are never read out, copied into the plan or shown. Their names are enough.

## ADOPT-PLAN-02 The new folder

In the root of the existing repo, on `main`:

```bash
mkdir new-version && cd new-version
guide init          # the choices; answer "yes" to: does an existing project move to this guide?
```

- **ADOPT-PLAN-02a** The folder is called `new-version/`, and is a whole project of this guide: its own `project.yml`, `package.json`, `infra/` and `docs/`. It shares no file with the old version. That is
  what makes the replacement one command.
- **ADOPT-PLAN-02b** The choices describe what the project **should** be. Where it can't be that yet, there is an ADR, such as for old names in the API (ADOPT-PLAN-06).
- **ADOPT-PLAN-02c** The tools of the old version must not see the folder: its linter, its tests, its TypeScript and its `.dockerignore` exclude `new-version/`. Then its build has to give the same as before. Two that are easy to miss: `node --test`
  without a path runs the new tests too, and `node_modules` in a `.dockerignore` means only the one in the root.
- **ADOPT-PLAN-02d** Git has only one set of hooks for the repo, and they belong to the old version. So `bash scripts/verify.sh` is run by hand in `new-version/` before every commit, until the replacement.
- **ADOPT-PLAN-02f** What the old `.gitignore` hides and the new version has too, such as `uploads/`, goes into `new-version/.gitignore` now. Until the replacement the old file covers both, so nobody notices that it is
- **ADOPT-PLAN-02g** Some tools look for their settings in the folders above too, and would find those of the old version. For Prettier, `new-version/` gets a `.prettierrc` with only `{}`, which is deleted at the replacement (STYLE-FMT-01).
  missing. Afterwards `git add .` would take the customers' files into git.
  Packages are installed there with `pnpm install --ignore-scripts`: the script `prepare` would put the new version's git hooks into the old repo.
- **ADOPT-PLAN-02e** Several repos that should become one: bring them together first, with their history (`git subtree add --prefix=<name> <address> main`). Then migrate.

## ADOPT-PLAN-03 Questions go to the developer, with a suggestion

What the agent can't know, it asks. Every question is in the plan, with what the agent suggests and why:

| # | Question | Suggestion | Decision |
|---|---|---|---|
| 1 | The page `/reports` had no visitor for 30 days. Do we move it? | No | |
| 2 | The table `users` has two columns for the phone number. Which one counts? | `phone2`: the app writes only that one | |

- **ADOPT-PLAN-03a** Always ask about: what isn't moved, data that looks wrong, logins and passwords, who else uses the API or the database, how long the project may stand still on the day of the replacement, and
  every point of [Expected problems](expected-problems.md) that fits.
- **ADOPT-PLAN-03b** No module is moved before every question has a decision. New questions come up later, and stop only the modules they are about: write them down when they are answered.
- **ADOPT-PLAN-03c** One question at a time, in simple words. The developer shouldn't have to read the code to answer.

## ADOPT-PLAN-04 The plan is a file

`docs/migration/plan.md` in the new folder ([template](../../../migration/plan.md)). It has what is there, the questions, the expected problems, the order, the fixes in the old version, the bugs for later, and the
checklist of the replacement. It is updated in the same commit as the work, so everybody, and every new agent, can go on from there.

## ADOPT-PLAN-05 The order

**1. Parts**, in this order. Each is a commit:

| Part | Done when |
|---|---|
| The new folder and its choices | `guide check` lists only what isn't there yet |
| The [tests for both versions](tests-first.md) can run | One test passes on the old version |
| The contract: the API **as it is** | `contracts/openapi.yaml` describes every endpoint that is moved |
| The database **as it is** | The first migration makes the same schema ([how](expected-problems.md#the-database)) |
| Shared code: settings, logging, errors, login | The empty app starts and is healthy |
| Images, deployment, backups | The empty app runs on staging |

**2. Apps.** Backends first, then what calls them.

**3. Modules.** Every app has a page, `docs/migration/<app>.md` ([template](templates/app.md)), with one line for each module: where it was, where it goes, what it needs, and two boxes.

- **ADOPT-PLAN-05a** A module comes after the ones it needs. Two that need each other are moved as one, or cut first as in
  [no circles](../../rules/structure/dependencies.md).
- **ADOPT-PLAN-05b** The first module is a small one that isn't important. It shows what the plan forgot. After it, the plan is corrected.
- **ADOPT-PLAN-05c** The one with the most risk comes second or third, not last. That is usually the money or the permissions.
- **ADOPT-PLAN-05d** A module is small enough when one agent can move it in one go: about ten endpoints or five pages. A larger one is cut.

## ADOPT-PLAN-06 What may stay different from the guide

The new code follows the guide from the first line. What people outside can see stays as it was, even when the guide would do it differently: addresses, names of fields, error answers, names of tables. **One** ADR
lists them, with the rule each one breaks and when it goes away, such as "with version 2 of the API".

*Checked (2026-12-25), on a made-up shop: the new folder, the plan and the questions (the answers were made up), the parts up to the shared code, and what the tools of the old version saw. **Not tried**: `contracts/openapi.yaml`, staging, several repos
that become one, and logs of a real server.*
