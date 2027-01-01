# Commit messages

Part of [Git](index.md).

## How it works

```
feat(orders): let customers cancel an order (#42)
│    │        │                             └─ the issue
│    │        └─ what the change does
│    └────────── where: a feature or an app
└─────────────── what kind of change it is

Orders could only be cancelled by phone, which took support an hour a day.
Shipped orders can't be cancelled, because the carrier doesn't take them back.

Closes #42
```

The first line is what everybody sees: in `git log`, on GitHub, in `git blame`. The text below it is for whoever asks
in a year *why* it was done like this. The code itself already shows *what* was done.

## GIT-MSG-01 The first line

Every commit message starts with `type(scope): summary (#issue)`.

- **GIT-MSG-01a** It has at most 72 characters, because GitHub cuts off longer lines.
- **GIT-MSG-01b** The summary completes the sentence "This commit will …": *let customers cancel an order*, not *cancelled orders*
  or *order cancelling*. There is no full stop at the end.
- **GIT-MSG-01c** The issue's number is at the end when the commit has an issue. Every change has one (QUAL-REV-01), except a release.
- **GIT-MSG-01d** An empty line comes after it, before any other text.

## GIT-MSG-02 The types

| Type | For | Version |
|---|---|---|
| `feat` | Something new that users or callers can do, or an improvement they notice | Minor |
| `fix` | Something that was wrong works now | Patch |
| `perf` | The same result, faster | Patch |
| `refactor` | Other code, the same behaviour | – |
| `docs` | Only documentation | – |
| `test` | Only tests | – |
| `build` | Dependencies, Dockerfiles, build settings | – |
| `ci` | The pipeline | – |
| `chore` | Anything else that isn't in the product, and the release commit | – |
| `revert` | An earlier commit is undone | – |

- **GIT-MSG-02a** No other types. When two fit, the one that users notice more wins: a feature with its tests and docs is
  `feat`.
- **GIT-MSG-02b** A type without a version doesn't ask for a release. A release that has only those is a patch (REL-VER-01).
- **GIT-MSG-02c** When a `refactor` changes what users see, it is a `feat` or a `fix`.

## GIT-MSG-03 The scope

The scope is one feature (`orders`) or one app (`web`), written like its folder. It MAY be left out when the change is about the
whole project. The names aren't kept in a list: a scope helps people to read the history, and no tool depends on it.

## GIT-MSG-04 Breaking changes

When people have to do something because of the change (REL-VER-01b), the message says so in two places:

```
feat(api)!: remove /v1/orders (#70)

BREAKING CHANGE: use /v2/orders. It returns the total in cents.
```

The `!` is seen in every list of commits. The line `BREAKING CHANGE:` says what people have to do, so it can go into the changelog
(REL-LOG-03).

## GIT-MSG-05 The text below

- **GIT-MSG-05a** It says why, and what else was considered, when the first line doesn't make that clear. A small fix doesn't
  need it.
- **GIT-MSG-05b** A rule with SHOULD that isn't followed is explained here, or in a code comment.
- **GIT-MSG-05c** `Closes #42` on its own line lets GitHub or Forgejo close the issue when `main` is pushed.
- **GIT-MSG-05d** No secrets, customer names or log extracts with personal data. A message can't be changed any more once it is on
  `main`.

## GIT-MSG-06 A hook checks it

The `commit-msg` hook in `lefthook.yml` runs `guide check --message` ([QUAL-HOOK-01](../code-quality/pre-commit-hook.md)).
It refuses a message in another format, and says what to write instead:

```
Commit message  ✖ 1 problem
  "Cancel an order" doesn't say what kind of change it is
  → write it like "feat(orders): let customers cancel an order (#42)" (GIT-MSG-01)
```

After a refusal nothing is lost: the files are still staged, so only `git commit` is repeated. Messages that Git writes itself for
commits that don't stay (`Merge …`, `fixup! …`) are let through. A missing issue number isn't reported.
