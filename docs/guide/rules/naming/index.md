# Code Style and Naming

How code looks and how things are named, in all four languages.

Most style is decided by tools, not people: each language has one formatter, run with its default
settings ([formatting](formatting.md)). Naming follows each language's official style guide,
plus a few rules that apply everywhere ([naming](naming.md)).

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [Formatting](formatting.md) | Formatters, defaults, CI check, editor setup | STYLE-FMT-* |
| 2 | [Naming](naming.md) | Case per language, glossary, abbreviations, booleans, functions, classes, units, singular vs plural, reserved names | STYLE-NAME-* |

Rule IDs in this topic have the form `STYLE-<AREA>-<NN>`. Stack-specific naming (file suffixes,
folder names) is in each [stack file](../../choices/stack/index.md) (`<STACK>-STR-*`).

## Enforcement

- Formatting: CI runs each formatter in check mode and fails on unformatted code
  (STYLE-FMT-02).
- Naming: the linters configured in [rules/code-quality](../code-quality/linting.md) check case and file names
  (`eslint-plugin-check-file` and sonarjs' naming rules, Ruff `N` rules, Checkstyle's Google config, Dart's
  `file_names` and naming lints), and `guide check` checks the reserved names (STYLE-NAME-10). The rest of [naming](naming.md) is checked in review.
