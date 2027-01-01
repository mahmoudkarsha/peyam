# Linting and type checking

Part of [Code Quality](index.md).

## QUAL-LINT-01 One linter setup per language

Each language uses its standard linter with the standard recommended preset, plus the plugins
other rules of this guide need:

| Language | Linter and preset | Plugins required by other rules |
|---|---|---|
| TypeScript | [oxlint](https://oxc.rs/docs/guide/usage/linter) with type checks, and the strict rules of [`oxlint.base.ts`](../../../../oxlint.base.ts) (QUAL-LINT-07) | `eslint-plugin-boundaries` (STR-08), `eslint-plugin-tsdoc` / `eslint-plugin-jsdoc` (DOC-CODE), `eslint-plugin-sonarjs` (QUAL-CPLX), `eslint-plugin-check-file` (STYLE-NAME) |
| Python | Ruff, with the rule sets `E`, `F`, `W`, `I`, `N`, `UP`, `B`, `SIM`, `PL`, `D`, `S`, `T20` | `import-linter` (STR-08, STR-DEP), `complexipy` (QUAL-CPLX) |
| Java | Checkstyle (Google config) + PMD (`quickstart` ruleset) | Spring Modulith + ArchUnit tests (STR-08) |
| Dart | `flutter_lints` (Dart packages: `lints/recommended`) | `riverpod_lint`, `public_member_api_docs` (DOC-CODE), in [`analysis_options.yaml`](../../choices/stack/flutter/templates/analysis_options.yaml) |

- Naming lints are on: `eslint-plugin-check-file` and sonarjs' `class-name`, `function-name` and `variable-name`, Ruff `N`, Checkstyle's naming
  checks, Dart's naming and `file_names` lints (STYLE-NAME-09).
- Security and logging lints are on: oxlint `no-console`, `no-eval`, `typescript/no-implied-eval`,
  `no-new-func`, `react/no-danger`; Ruff `S` and `T20`; PMD `SystemPrintln`; Dart `avoid_print`
  (OBS-LOG-01, SEC-IO-08).
- Rules that only check formatting are off; the formatter owns formatting (STYLE-FMT-01).

## QUAL-LINT-02 Strict type checking

| Language | Setting |
|---|---|
| TypeScript | `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitOverride": true` in `tsconfig.json`; `tsc --noEmit` runs in `lint`, with TypeScript 7 (QUAL-LINT-08) |
| Python | Every function has type hints; `mypy --strict` runs in `lint` |
| Java | `javac -Xlint:all -Werror` |
| Dart | `strict-casts`, `strict-inference`, `strict-raw-types` in `analysis_options.yaml` |

`any` (TypeScript), `Any` (Python) and `dynamic` (Dart) are only used at boundaries where the type
is truly unknown (parsed JSON before validation), never to silence the type checker.

## QUAL-LINT-03 Zero warnings

Lint and type checking pass with **no errors and no warnings**. A rule is either an error or off;
there is no "warning we live with". `oxlint --deny-warnings`, `dart analyze --fatal-infos`. Not `flutter analyze`: tested with
Flutter 3.47, it says "No issues found" where `dart analyze` shows five from plugins such as `riverpod_lint`.

## QUAL-LINT-04 Suppressions name the rule and the reason

A suppression turns off one rule for one line (or one function) and says why:

```ts
// oxlint-disable-next-line typescript/no-explicit-any -- the SDK's callback type is any
```

```python
result = legacy_call()  # noqa: PLR0913 - signature fixed by the payment provider's SDK
```

- No file-wide or blanket suppressions (`/* oxlint-disable */`, `# noqa` without a code,
  `@SuppressWarnings("all")`).
- Turning a rule off for the whole project needs an ADR.

## QUAL-LINT-05 One `lint` command

Every TypeScript app and package has a `lint` script that runs everything in this topic (linter, type
checker, complexity), so `turbo run lint` covers them all. For the other languages, `scripts/verify.sh` calls the
same tools in each app's folder (STR-03f). CI runs the same commands as developers.

## QUAL-LINT-06 Generated code is excluded

Generated code (`generated/`, `*.g.dart`, `*.freezed.dart`, OpenAPI clients) is excluded from linting
and complexity checks in the linter's config, and nothing else is.

## QUAL-LINT-07 oxlint for all TypeScript

### How it works

[oxlint](https://oxc.rs/docs/guide/usage/linter) is a linter for JavaScript and TypeScript, written in Rust. Vite's starter installs it. It has
most of the known rules built in, and three parts work together:

| Part | What it does | Package |
|---|---|---|
| oxlint | Reads the files and runs its built-in rules | `oxlint` |
| Type checks | Runs the rules that need to know types, such as "this promise is never awaited" | `oxlint-tsgolint` |
| Plugins | Runs rules that were written for ESLint, inside oxlint. ESLint itself never runs | `eslint-plugin-…` |

The rules are in two files. `oxlint.base.ts`, at the root of the repo, has what is the same everywhere. It comes from this guide, and
`guide update` renews it. Each app has a small `oxlint.config.ts` of its own, with what differs: its limits and its architecture's import rules.

```text
shop/
├── oxlint.base.ts              # from the guide: strict types, names, doc comments, security
└── apps/
    ├── api/oxlint.config.ts    # extends base; import rules of "layered"
    └── web/oxlint.config.ts    # extends base and react; import rules of "feature-layered", and the design rules
```

The architecture's page shows the app's whole file, for example layered. A package without an
architecture needs only this:

```ts
import { defineConfig } from "oxlint";
import { base } from "../../oxlint.base.ts";

export default defineConfig({
  extends: [base],
  options: { typeAware: true },
  ignorePatterns: ["**/generated/**"],
  rules: {
    "sonarjs/cognitive-complexity": ["error", 15],
    "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
    "max-params": ["error", { max: 4 }],
  },
});
```

### Rules

- **QUAL-LINT-07a** Every TypeScript app and package uses oxlint, and extends `oxlint.base.ts`. ESLint isn't run next to it.
- **QUAL-LINT-07b** `options.typeAware` is on. Without it the type rules are skipped, and nothing says so.
- **QUAL-LINT-07c** `settings` and `ignorePatterns` (QUAL-LINT-06) are written in the app's own file: oxlint ignores them in a file that is
  extended.
- **QUAL-LINT-07d** Lint runs from the app's folder (`turbo run lint`, or `root:` in the hook), because the plugins read paths from there.
- **QUAL-LINT-07e** `oxlint`, `oxlint-tsgolint` and the plugins have exact versions in `package.json` (`"1.99.0"`, not `"^1.99.0"`). oxlint calls its support for
  plugins alpha, so a small update may change it.
- **QUAL-LINT-07f** After setting up or updating the linter, write one import that the architecture forbids and check that lint reports it. A
  plugin that is set up wrongly reports nothing, which looks the same as clean code.

Install, at the root of the repo (`-w` only in a monorepo):

```bash
pnpm add -D -E -w oxlint oxlint-tsgolint eslint-plugin-boundaries eslint-import-resolver-typescript \
  eslint-plugin-sonarjs eslint-plugin-check-file eslint-plugin-jsdoc eslint-plugin-tsdoc
```

The app's `lint` script: `tsc --noEmit && oxlint --deny-warnings`, followed by the search for circles between features
([STR-DEP-04](../structure/dependencies.md)). The root's one also looks for unused code ([QUAL-DEAD-01](dead-code-and-duplication.md)).

**What oxlint can't check yet**, so review does: commented-out code, the names of types and enums, and conditions that are always true
(`no-unnecessary-condition`, which is still experimental).

## QUAL-LINT-08 TypeScript 7, with version 6 for older tools

### How it works

TypeScript 7 is the compiler rewritten in Go, and much faster. Its command, `tsc`, works as before. What changed is the part that *other tools*
load into their own code: version 7 has no longer the one they know. The Nest CLI and some linter plugins stop with an error because of it.

Microsoft publishes version 6 under a second name for these tools, so both are installed:

| In `package.json` | What it is | Who uses it |
|---|---|---|
| `"@typescript/native": "npm:typescript@^7.1.2"` | TypeScript 7 | You: the `tsc` command |
| `"typescript": "npm:@typescript/typescript6@^6.0.2"` | TypeScript 6 | Tools that load `typescript` in their code |

### Rules

- **QUAL-LINT-08a** Every repo with TypeScript has both lines, written exactly like this. `pnpm exec tsc --version` prints 7.
- **QUAL-LINT-08b** Types are always checked with `tsc`, so with version 7. `nest build` only writes the JavaScript.
- **QUAL-LINT-08c** The second line goes away when the tools of the project work without it.

```bash
pnpm add -D "@typescript/native@npm:typescript@^7.1.2" "typescript@npm:@typescript/typescript6@^6.0.2"
```

*Tested with TypeScript 7.1, oxlint 1.99, Vite 8.4, Vitest 5.1 and NestJS 12.7: a React app was built, type-checked, tested and linted, with every
deliberate mistake reported; a NestJS app was built with `nest build` and with `tsc`, and answered a request. This guide's own tool uses the same setup.*

## Templates

| File | Copied to | What it is |
|---|---|---|
| [oxlint.base.ts](../../../../oxlint.base.ts) | `oxlint.base.ts` at the root of the repo | The rules of every TypeScript app and package |
