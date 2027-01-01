# The Workspace of a TypeScript Monorepo

Part of [Structure](index.md).

## How it works

A monorepo with TypeScript apps is one **pnpm workspace**: one `pnpm-lock.yaml` for everything, and the apps can use each other's packages without publishing them. **Turborepo** knows which one needs which. It builds
the packages first, runs the rest at the same time, and doesn't repeat what hasn't changed.

```mermaid
flowchart LR
  contract["contracts/openapi.yaml"] -->|"generate"| sdk["packages/sdk-api-ts"]
  sdk -->|"build first"| web["apps/web"]
  authorization["packages/authorization"] -->|"build first"| web
  authorization -->|"build first"| api["apps/api"]
```

## STR-WS-01 The three files at the root

| File | What it says |
|---|---|
| [package.json](templates/workspace/package.json) | The version of pnpm, and the scripts for everything at once. No libraries of an app: only tools that all use |
| [pnpm-workspace.yaml](templates/workspace/pnpm-workspace.yaml) | Where the apps and packages are |
| [turbo.json](templates/workspace/turbo.json) | What has to be done before what |

- **STR-WS-01a** `packageManager` names an exact version. The images and the CI use the same one.
- **STR-WS-01b** Every app has the scripts `build`, `dev`, `lint` and `test`, because the root calls them by these names. `e2e/` has `test` too, but the root leaves it out: it needs the whole stack (TEST-RUN-02).

## STR-WS-02 The first day, in this order

1. `guide init`, then `git init` and the three files above.
2. The tools that all apps use, with `lefthook` among them: `pnpm add -D -E -w lefthook prettier turbo knip jscpd dependency-cruiser @swc/core`, and those of [QUAL-LINT-07](../code-quality/linting.md). `lefthook` comes first,
   because every install ends with `prepare`, which starts it.
3. Each app with its own tool: `pnpm dlx @nestjs/cli@latest new api --directory apps/api --skip-git --package-manager pnpm`, `pnpm create vite apps/web --template react-ts`. Others are on the [page of the stack](../../choices/stack/index.md).
4. What the starters bring and the project has already goes: their `.git*`, `.prettierrc`, `.oxlintrc.json`, `eslint.config.*`, `AGENTS.md`, `CLAUDE.md`, lockfile and example code. So does everything that sends data to
   somebody else, such as Nest's `@nestjs/observe` and `@nestjs/mau`.
5. `guide update`, which adds what depends on the apps, such as their Dockerfiles. Then `guide check`.

## STR-WS-03 A package of our own

- **STR-WS-03a** Node can't run TypeScript from another package, so a package that a backend uses is built: `"build": "tsc -p tsconfig.build.json"`, and its `exports` lead to `dist/`.
- **STR-WS-03b** A package with generated code has `"build": "pnpm generate"` at least. The images run only `build` in the packages, so without it the web app is built without its client.
- **STR-WS-03c** In `project.yml` it is `{ type: library, stack: nestjs, architecture: none, package-registry: none }`, also when it has nothing to do with NestJS: for a package, `stack` says only which language's checks it
  gets. A package with React components has `stack: react`.

*Checked (2026-12-25) by building a small shop this way: pnpm 10, Turborepo 2.11, Nest 12, Vite 8.*
