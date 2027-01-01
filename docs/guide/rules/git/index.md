# Git

**Always applies.** What a commit message says, and how a change gets from its branch onto `main`.

## How it works

`main` is the history of the project. People and tools read it long after the work is done: to find out why a line
is there, to pick the next version number, or to undo something in a hurry. Two agreements make that possible:

- **One issue is one commit on `main`.** All steps on the way are pressed into one commit when the branch is merged.
- **Every message says what kind of change it is**, in the format of
  [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).

```mermaid
gitGraph
  commit id: "feat(cart): … (#38)"
  commit id: "fix(orders): … (#40)"
  branch feat/42-cancel-order
  commit id: "try"
  commit id: "review"
  checkout main
  commit id: "feat(orders): … (#42)" type: HIGHLIGHT
  commit id: "chore(release): 1.5.0" tag: "v1.5.0"
```

The branch isn't joined to `main` in this picture, because only its result arrives there, as one new commit. This is
what it gives you:

| You want to | You do |
|---|---|
| See what happened since the last release | `git log --oneline`: one line per issue |
| Pick the next version | Look at the types: `fix` is a patch, `feat` a minor ([REL-VER-03](../releases/versions.md)) |
| Undo a feature | `git revert <commit>`: one commit, nothing forgotten |
| Find out why a line exists | `git blame` leads to the commit, and `(#42)` to the issue |

### Why not a tool like release-please

[release-please](https://github.com/googleapis/release-please) reads the same messages, writes the changelog from them and
opens a pull request for each release. The guide uses its standard but not the tool, because three agreements are different here:
the changelog is written for users and not for developers (REL-LOG-03), the tag comes after the check on staging
(REL-MAKE-03), and changes are merged locally with any CI, without pull requests (QUAL-REV-04). A project that
later wants the tool already has the messages it needs.

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [Commit messages](commit-messages.md) | The format, the types, breaking changes, the hook | GIT-MSG-* |
| 2 | [Branches and merging](branches.md) | Names, one commit per issue, undoing, protecting `main` | GIT-BRANCH-*, GIT-MERGE-*, GIT-SAFE-* |

How a change is tested and reviewed before that is in [code review](../code-quality/code-review.md).

## Enforcement

`guide check --message <file>` checks the format of a message. The commit-msg hook runs it for every commit (GIT-MSG-06).
Whether the type is the right one, and whether the text is clear, is checked by the owner.
