# Pre-commit hook

Part of [Code Quality](index.md).

## How it works

A Git hook is a command that Git runs at a certain moment. When it fails, Git stops. Two moments matter here:
just before a commit is made (`pre-commit`), and when its message is written (`commit-msg`).

Git keeps hooks in `.git/hooks/`, which is not part of the repo, so on their own they don't reach anyone else.
[Lefthook](https://lefthook.dev/) solves that: the hooks are described in `lefthook.yml`, which is in the repo, and
`lefthook install` connects Git to it once per clone.

```mermaid
flowchart LR
  commit["git commit"] --> format["format<br/>the staged files"]
  format --> check["check<br/>linters, TODO comments, secrets"]
  check --> message["message<br/>its format"]
  message --> done["The commit is made"]
  check -. "a problem" .-> stop["No commit.<br/>The files stay staged"]
  message -. "a problem" .-> stop
```

- **Only staged files** are looked at, so it takes seconds, however big the repo is.
- **Formatting comes first and fixes by itself.** The formatted files are staged again, so the commit has them.
- **The checks come after it**, all at the same time. If they ran together with the formatter, a linter could read a
  file that is only half written.
- A job whose kind of file isn't staged is skipped. A commit with only a README doesn't start the Java tools.

## QUAL-HOOK-01 Lefthook runs before every commit

Every repo has `lefthook.yml` at its root. `guide init` writes it for the apps in `project.yml`, and `guide update`
brings it up to date after an app was added. For a React app and a FastAPI backend it is:

```yaml
pre-commit:
  jobs:
    - name: format
      group:
        parallel: true
        jobs:
          - name: prettier
            glob: "*.{ts,tsx,js,mjs,cjs,css,json,yaml,yml,md}"
            run: npx prettier --write {staged_files}
            stage_fixed: true
          - name: ruff apps/api
            root: apps/api/
            glob: "*.py"
            run: uv run ruff format {staged_files} && uv run ruff check {staged_files}
            stage_fixed: true

    # After the formatting, so no two jobs work on the same file at the same time.
    - name: check
      group:
        parallel: true
        jobs:
          - name: oxlint apps/web
            root: apps/web/
            glob: "*.{ts,tsx}"
            run: npx oxlint --deny-warnings {staged_files}
          - name: todo comments
            run: guide check --staged
          - name: secrets
            run: gitleaks git --pre-commit --staged --redact --no-banner

commit-msg:
  jobs:
    - name: message
      run: guide check --message {1}
```

| Job | In projects with | Rule |
|---|---|---|
| `prettier` | TypeScript, or a docs site | STYLE-FMT-01, 04 |
| `ruff <app>` | A Python app: one job per app | STYLE-FMT-01 |
| `spotless <app>` | A Java app: one job per app | STYLE-FMT-01 |
| `dart format` | Flutter | STYLE-FMT-01 |
| `oxlint <app>` | A TypeScript app: one job per app, in its folder, because that is where its config is | QUAL-LINT-07d |
| `todo comments` | Every project | QUAL-TODO-02 |
| `secrets` | Every project | SEC-SECRET-03 |
| `message` | Every project | [GIT-MSG-06](../git/commit-messages.md) |

A project MAY add jobs of its own. `guide update` then leaves the file alone and reports it as kept, so a job for a new
app is added by hand.

## QUAL-HOOK-02 Installed with the project

- `lefthook install` is part of the setup in `docs/getting-started.md` (DOC-START-04). In a repo with
  Node, Lefthook is a dev dependency of the root `package.json` and `"prepare": "lefthook install"` runs it, so
  `pnpm install` turns the hooks on.
- `gitleaks` and `guide` are installed on the computer, and listed under the prerequisites.

## QUAL-HOOK-03 Never skipped

Commits never use `--no-verify`, and AI agents are told so in `AGENTS.md`. When the hook fails,
the problem is fixed, not bypassed.

## QUAL-HOOK-04 The hook is fast; `verify.sh` is complete

The hook checks staged files only. The full check (types, tests, every file) is
`scripts/verify.sh` before review (QUAL-REV-02) and CI on `main`.
