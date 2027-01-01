# Module by module

Part of [Adopting the guide](index.md).

## How it works

Every module goes the same way, and at the end of it there is one commit:

```mermaid
flowchart TB
  tests["Tests for it pass on the old version"] -->|"commit"| code["New code, by the rules of the guide"]
  code --> same{"The same tests pass<br/>on the new version?"}
  same -->|"no"| why{"Who is wrong?"}
  why -->|"the new code"| code
  why -->|"the old version has a bug"| keep["Do the same, and write it down for later"] --> code
  same -->|"yes"| check["verify.sh, and the lead agent reads it"] -->|"commit"| done["Tick it, next module"]
```

"Moving" doesn't mean copying files. The old code is the **description** of what has to happen. The new code is written in the structure of the guide: its layers, names, errors and tests. A calculation that is
right and clear may be taken over as it is.

## ADOPT-MOVE-01 The steps of a module

1. Read the old code, its page in the plan, and the tests from the outside.
2. Write down the business rules in the feature's `README.md` (DOC-FEAT-01). Strange ones too: `5% discount, but never on Mondays`.
3. Write the new code with its own unit and integration tests, as for any feature.
4. Run the tests from the outside against the new version.
5. Run `bash scripts/verify.sh` in `new-version/`.
6. Tick the box in `docs/migration/<app>.md`, in the same commit. When subagents move the modules, the lead agent does it, after the module is on `main` (ADOPT-MOVE-03c).

## ADOPT-MOVE-02 A difference is never decided alone

- **ADOPT-MOVE-02a** The new version does what the old one did, also when that is a bug. The bug goes to *Bugs for later* in the plan. The developer may decide to repair one at once: then the test changes too, and the
  plan says so.
- **ADOPT-MOVE-02b** A security hole is the exception. It is closed in the new version, and the developer hears of it the same day, because the old one still runs.
- **ADOPT-MOVE-02c** Code that nobody understands is not left out. Ask, or do the same.

## ADOPT-MOVE-03 Subagents

Several modules can be moved at the same time, when none of them needs another one of them.

- **ADOPT-MOVE-03a** One agent has one module, and its own copy of the repo: `git worktree add ../shop-orders -b refactor/12-move-orders`. That copy has only what git knows. The lead agent
  gives it the rest: the packages are installed, each version gets a `.env` with ports of its own, and each a database of its own, because the tests write.
- **ADOPT-MOVE-03b** It gets the text of [subagent.md](templates/subagent.md): its module, the pages to read, what it may change, and when it is done.
- **ADOPT-MOVE-03c** Only the lead agent changes what all of them share: the contract, the database schema, the shared code, the packages, the plan. A subagent that needs something there says so and waits. Otherwise two
  agents solve the same thing in two ways. The one exception is the line that switches its module on, such as the import in `app.module.ts`: without it, the subagent can't run a single test.
- **ADOPT-MOVE-03d** The lead agent runs the tests again itself, after the module is on `main` together with the others. "All tests pass" in a report is not a test.
- **ADOPT-MOVE-03e** The first module is moved by one agent alone (ADOPT-PLAN-05b). Then two or three at a time, not ten: somebody has to read what they write.

## ADOPT-MOVE-04 Commits

As always, one issue is one commit on `main` ([Git](../../rules/git/index.md)). A module has two: the tests first, then the move.

```text
test(orders): describe what the old version does (#11)
refactor(orders): move to the new version (#12)
```

`main` can be released at any time, because the old version is untouched, and nothing starts the new one in production.

## ADOPT-MOVE-05 The old version stands still

- **ADOPT-MOVE-05a** From the first moved module on, the old version gets **urgent fixes only**. New features wait. The clients hear that before it starts, and how long it will take.
- **ADOPT-MOVE-05b** Every fix comes with a test in `same-as-before/`, and a line in the plan under *Fixes in the old version*. The line is ticked when the new version passes that test too.
- **ADOPT-MOVE-05c** A migration that takes longer than about two months is cut: move fewer modules, and leave out what nobody uses. The longer it stands still, the more urgent every wish becomes.

*Checked (2026-12-25), on a made-up shop: products, customers and orders moved one after the other, and the bugs that had to stay. The text for subagents was followed by the same agent, in the same folder. **Not tried**: several
subagents at the same time, and fixes in the old version during the migration.*
