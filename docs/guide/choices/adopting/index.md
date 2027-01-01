# Adopting the guide

**Choice, per project.** Whether an existing project is moving to this guide right now. Setting: `adopting:` in [`project.yml`](../../project-file.md): `no` (default) or `yes`.

## How it works

An existing project works. People use it, and much of what it does is written nowhere: only the code knows. A migration must not lose any of that. So the old version isn't
changed step by step. **A new one grows next to it**, in a folder of its own, and replaces it in one go when it does everything the same:

```mermaid
flowchart LR
  look["1. Look<br/>what is there"] --> talk["2. Discuss<br/>with the developer"]
  talk --> plan["3. Plan<br/>parts, apps, modules"]
  plan --> protect["4. Protect<br/>tests on the old version"]
  protect --> move["5. Move<br/>module by module"]
  move -->|"next module"| protect
  move --> switch["6. Replace<br/>once, at the end"]
```

While this goes on, the repo looks like this:

```text
shop/
├─ src/, public/, …        the old version: runs in production, gets urgent fixes only
└─ new-version/            a whole project of this guide
   ├─ project.yml          its choices, with adopting: yes
   ├─ apps/, contracts/, infra/, docs/
   ├─ docs/migration/      the plan, and a page for each app
   └─ e2e/same-as-before/  the tests that both versions must pass
```

Three ideas carry it:

- **The same tests run against both versions.** They look from the outside, like a client: they call the API and click through the pages. They pass on the old version first. When
  they pass on the new one too, it does the same.
- **Nothing else changes.** No new features, no nicer addresses, no renamed columns. When something breaks, it was the move, and not one of five other things.
- **Every step is a commit, and nothing is lost.** The old version keeps a tag. The replacement is one commit, and undoing it is one command.

### Who does what

| | Does |
|---|---|
| The lead agent | Looks, asks, writes the plan, sets up the new folder, gives out the modules, checks and commits each one |
| Subagents | One module each, in a copy of the repo of their own |
| The developer | Answers the questions, decides about every difference, says yes to the replacement |

## Contents

| # | Page | Covers | Rules |
|---|---|---|---|
| 1 | [Look, discuss, plan](plan.md) | The new folder, what to find out, questions for the developer, the order | ADOPT-PLAN-* |
| 2 | [Tests first](tests-first.md) | Tests that run against both versions, and what they must cover | ADOPT-TEST-* |
| 3 | [Module by module](modules.md) | Moving one module, subagents, commits, fixes in the old version | ADOPT-MOVE-* |
| 4 | [The replacement](replacement.md) | The checklist, a rehearsal, the day itself, the way back | ADOPT-REPLACE-* |
| 5 | [Expected problems](expected-problems.md) | What usually goes wrong, and what to do about it: databases, logins, apps on phones | – |

## ADOPT-01 When to do it this way

| Situation | Way |
|---|---|
| The project was built without this guide | `adopting: yes`, as on these pages |
| It follows the guide, and one choice changes, such as the storage | Not this. Change `project.yml` and run `guide update`: it says what the change means, and which page to read |
| It is an experiment without users or real data | Start a new project, and copy what is worth it. Nobody misses the rest |
| It runs, and hardly ever changes | Leave it. A migration costs more than it gives |

- **ADOPT-01a** The old version MUST NOT be reworked at the same time.
- **ADOPT-01b** `adopting: yes` ends with the replacement (ADOPT-REPLACE-06). It is never a permanent state.

## Templates

| File | Copied to | Rule |
|---|---|---|
| [plan.md](../../../migration/plan.md) | `docs/migration/plan.md`, by `guide init` | ADOPT-PLAN-04 |
| [app.md](templates/app.md) | `docs/migration/<app>.md`, by hand, one for each app | ADOPT-PLAN-05 |
| [subagent.md](templates/subagent.md) | Nowhere. The text a subagent gets for its module | ADOPT-MOVE-03 |

## Enforcement

With `adopting: yes`, `guide check` fails when:

- the plan is missing, or an app has no page (ADOPT-PLAN-04, 05);
- a module is ticked as moved, and its tests didn't pass on the old version before (ADOPT-TEST-01);
- a module is ticked as moved, while a question to the developer has no answer (ADOPT-PLAN-03).

With `adopting: no`, it fails when `docs/migration/` is still there (ADOPT-REPLACE-06).
