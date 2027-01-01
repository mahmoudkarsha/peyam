# Code review

Part of [Code Quality](index.md).

Code is written by AI agents and reviewed by the project owner. Every change follows four steps:

```mermaid
flowchart LR
  issue["Issue"] --> branch["1. Branch"]
  branch --> verify["2. Run tests"]
  verify --> review["3. Owner reviews"]
  review -->|changes needed| branch
  review -->|approved| merge["4. Agent commits, merges, pushes"]
```

## QUAL-REV-01 One branch per issue

Every change starts from an issue and gets its own branch, named after it:
`<type>/<issue-number>-<short-name>` (`feat/42-cancel-order`, `fix/57-total-rounding`), with a type of
[GIT-MSG-02](../git/commit-messages.md). A branch holds
only that issue's work. Nobody commits to `main` directly.

## QUAL-REV-02 Run the tests

Before review, `scripts/verify.sh` runs everything CI runs on a branch: format check, lint, type checks,
tests and `guide check`. It MUST pass. A branch that doesn't pass isn't reviewed.

[`verify.sh`](../../../../scripts/verify.sh) is a start for the project's own: it finds the apps of each stack and runs their usual
commands. It can leave out a check (`--skip-tests`, `--skip-lint`, …), and says so at the end. An agent does that only when the owner
asks.

## QUAL-REV-03 The owner reviews

The owner reads the whole diff and checks:

- it does what the issue asks, and nothing else;
- the design follows this guide (features and layers, rules/design), and the
  names say what things are;
- the tests cover the business rules and follow [what to test](../testing/what-to-test.md), not just the lines;
- docs changed with the code: feature README, diagrams, public docs (DOC-FEAT-05, DOC-DIA-07,
  DOC-PUB-05), and a line in `CHANGELOG.md` when users notice the change (REL-LOG-02);
- no secrets, debug code or commented-out code.

Changes needed go back to the agent, and the steps repeat from QUAL-REV-02.

## QUAL-REV-04 The agent commits and merges

When the owner approves, the owner asks the agent to commit, merge the branch into `main` locally as **one
commit**, push, and delete the branch. [Branches and merging](../git/branches.md) has the commands (GIT-MERGE-01), and
[commit messages](../git/commit-messages.md) the format.

CI then runs on `main` (DEP-CI-03). If `main` turns red, fixing it comes before any other
work.

## QUAL-REV-05 When a team joins

When a second person works on a project, review moves to pull requests: one approval from someone
who didn't write the code, and a green CI before merging. Those rules are written when needed.
