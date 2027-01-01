# Branches and merging

Part of [Git](index.md).

## GIT-BRANCH-01 One long-lived branch

- **GIT-BRANCH-01a** `main` is the only branch that stays. It always works, and staging runs it. There is no `develop`, and there are
  no branches per environment: which version runs where is decided when it is deployed, not by a branch.
- **GIT-BRANCH-01b** Every change has its own branch, `<type>/<issue>-<short-name>`, such as `feat/42-cancel-order`
  ([QUAL-REV-01](../code-quality/code-review.md)). The types are those of [commit messages](commit-messages.md) (GIT-MSG-02). A
  release uses `release/1.5.0` (REL-MAKE-02).
- **GIT-BRANCH-01c** A branch lives for days, not weeks. The longer it lives, the more `main` has moved away from it. Bigger work
  is split into issues that each work on their own (REL-MAKE-01b).

## GIT-MERGE-01 One issue is one commit

After the owner approved the change (QUAL-REV-03), it is squashed: everything on the branch becomes one commit on `main`.

```bash
git switch main
git pull --ff-only
git merge --squash feat/42-cancel-order
git commit                                   # one message for the whole issue
git diff --quiet main feat/42-cancel-order && git branch --delete --force feat/42-cancel-order
git push
```

- **GIT-MERGE-01a** Commits on the branch are only for the work itself: save as often as you like. They need the format too, because the
  hook checks every commit, but nobody reads them later.
- **GIT-MERGE-01b** `--force` is needed because Git compares commits, and the squashed one is new to it. The `git diff` before it makes
  that safe: the branch is only deleted when `main` has exactly the same files.
- **GIT-MERGE-01c** When a branch holds two changes that could be undone separately, they were two issues. Split them.

## GIT-MERGE-02 First up to date, then tested

When `main` has moved since the branch began, bring it into the branch first, and run the tests again:

```bash
git switch feat/42-cancel-order
git merge main
scripts/verify.sh
```

Two changes that each pass their tests can still break each other. This is where it shows, instead of on `main`. Solve
conflicts here too, never while squashing.

## GIT-MERGE-03 Undoing

A commit on `main` is undone with a new commit, on a branch like every other change:

```bash
git revert --no-commit <commit>
git commit -m "revert: feat(orders): let customers cancel an order (#42)" -m "This reverts commit <commit>. Orders were cancelled twice."
```

`--no-commit` leaves the message to you. Without it, `git revert` writes one of its own in another format, and the hook doesn't
run.

The text says what went wrong. When users noticed the change, its line in the changelog goes too, or a new one says that it is gone
(REL-LOG-02). A database migration isn't undone by a revert ([DEP-MIG](../migrations/index.md)).

## GIT-SAFE-01 What is on `main` stays

- **GIT-SAFE-01a** `main` is never force-pushed, and its commits are never rewritten (`rebase`, `commit --amend`, `reset`) once they are
  pushed. Images, tags and changelogs point to them.
- **GIT-SAFE-01b** A released tag is never moved or deleted (REL-VER-04a).
- **GIT-SAFE-01c** On your own branch, rewriting is fine until somebody else works on it.
- **GIT-SAFE-01d** A secret that was committed is replaced, not only removed: [SEC-SECRET](../security/secrets.md).
- **GIT-SAFE-01e** An agent that finds changes it didn't make asks first. It never throws them away with `reset --hard`, `checkout -- .`
  or `clean`.

## GIT-SAFE-02 The server refuses it too

- **GIT-SAFE-02a** The place where the code is refuses to overwrite or delete `main`, and to move a version tag, as far as it can. How is on the page of the option: [GitHub](../../choices/repository/github.md) or
  Forgejo.
- **GIT-SAFE-02b** Pull requests aren't required as long as one person merges locally (QUAL-REV-04). When a team joins (QUAL-REV-05), they are.
