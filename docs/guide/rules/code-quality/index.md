# Code Quality

The automatic checks every change passes: linters and strict type checking, limits on complexity,
function length and parameters. Every project has all of them. Tools such as SonarQube can be added on top, but never replace them:
see extra quality checks.

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [Linting and type checking](linting.md) | One linter setup per language, strict types, zero warnings, suppressions | QUAL-LINT-* |
| 2 | [Complexity limits](complexity.md) | Cognitive complexity ≤ 15, functions ≤ 50 lines, ≤ 4 parameters | QUAL-CPLX-* |
| 3 | [Code review](code-review.md) | Branch per issue, run tests, owner reviews, agent merges (also the definition of done) | QUAL-REV-* |
| 4 | [Pre-commit hook](pre-commit-hook.md) | Lefthook formats and lints staged files | QUAL-HOOK-* |
| 5 | [Dead code and duplication](dead-code-and-duplication.md) | Unused code and dependencies, commented-out code, jscpd ≤ 3% per app | QUAL-DEAD-*, QUAL-DUP-* |
| 6 | [TODO comments](todo-comments.md) | `TODO(#123): …` only | QUAL-TODO-* |

Rule IDs in this topic have the form `QUAL-<AREA>-<NN>`.

## Where the checks run

| Check | Editor | Locally (pre-commit hook, `scripts/verify.sh`) | CI |
|---|---|---|---|
| Linters, type checking, complexity limits | ✅ (on save) | ✅ (`scripts/verify.sh`, QUAL-REV-02) | ✅ always (DEP-CI-03) |
| Formatting, TODO format | ✅ (on save) | ✅ hook on staged files, `verify.sh` on all | ✅ always |
| Dead code, unused dependencies, duplication | | ✅ `verify.sh` | ✅ always |
| SonarQube | ✅ with SonarQube for IDE (optional) | With `sonarqube: local` or `both` | With `sonarqube: ci` or `both` |

The complexity limits are linter rules, so they run wherever lint runs and need no separate setup.

## Enforcement

- Linters, type checkers and complexity rules fail the `lint` step in CI.
- [`guide check`](../../project-file.md#enforcement) checks TODO comments (QUAL-TODO-01) and copied code
  (QUAL-DUP-01), the `code-quality-check` setting in
  `project.yml` and the files it requires (QUAL-SONAR-02, QUAL-SONAR-03), and that each app's
  linter configs use the app's limits (CLS-LIM-03).
- The numbers in this topic are defaults; each app sets its own in `project.yml`
  ([CLS-LIM](../../project-file.md#limits)).
