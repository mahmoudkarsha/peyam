# Formatting

Part of [Code Style and Naming](index.md).

## STYLE-FMT-01 One formatter per language, default settings

| Language | Formatter | Line length (its default) |
|---|---|---|
| TypeScript, JavaScript | [Prettier](https://prettier.io/) | 80 |
| Python | [Ruff formatter](https://docs.astral.sh/ruff/formatter/) (`ruff format`) | 88 |
| Java | [google-java-format](https://github.com/google/google-java-format), run by [Spotless](https://github.com/diffplug/spotless) | 100 |
| Dart | `dart format` | 80 |

- Every formatter runs with its **default settings**. No config files that change style
  (`.prettierrc` with options, `line-length` in `pyproject.toml`): the defaults are the standard,
  and arguing about them costs more than any of them.
- The formatter's version is pinned with the project's other dev dependencies, so everyone gets
  the same output.

## STYLE-FMT-02 CI fails on unformatted code

CI runs every formatter in check mode on every build (DEP-CI-03):

| Language | Command |
|---|---|
| TypeScript | `prettier --check .` |
| Python | `uv run ruff format --check` |
| Java | `./gradlew spotlessCheck` |
| Dart | `dart format --output=none --set-exit-if-changed .` |

## STYLE-FMT-03 Format on save

Editors format on save with the same formatter. The repo commits the editor settings that do
this (`.vscode/settings.json` with recommended extensions, or the IDE's equivalent), and
`.editorconfig` (STR-04) sets the basics: LF line endings, UTF-8, final newline, and the
indentation each formatter uses.

## STYLE-FMT-04 Other files are formatted too

JSON, YAML and Markdown files SHOULD be formatted with Prettier (in a repo with Node, which every
monorepo has through Turborepo). Generated files (`generated/`, `*.g.dart`, lockfiles) are excluded
in the formatter's ignore file, and nothing else is.

## STYLE-FMT-05 Formatting-only changes stand alone

Reformatting existing code (adding a formatter, upgrading one) is an issue and a branch of its own with no other
changes, so reviews of real changes don't drown in whitespace. Its commit is listed in
`.git-blame-ignore-revs`.
