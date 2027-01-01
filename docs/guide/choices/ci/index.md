# CI

**Choice, per project.** What runs the checks, builds the images and pushes them. Setting: `ci:` in
[`project.yml`](../../project-file.md).

| Option | Choose it when |
|---|---|
| [`jenkins`](jenkins.md) (default) | Your own Jenkins server builds the images and pushes them to your [registry](../registry/index.md) |
| `github-actions` | GitHub runs it, so there is no server to look after. The registry must be reachable from the internet |
| `forgejo-actions` (default with `repository: forgejo`) | The code is on your own Forgejo, and you have a second machine for the builds |
| `local` | You work alone, and run one script on your own computer. Nothing checks `main` after you |

## How it works

CI is a computer that does the same work after every push, so nobody can forget a step. The work itself is in the
project's `scripts/`, and it is the same for every option. An option only decides **who starts the scripts**: a
Jenkins server, GitHub, Forgejo, or you. That is why a project can change its CI without changing how it is built, and why
everything that CI does can also be tried on a laptop.

The rules on this page apply to every option. The option's own page says how to set it up.

## DEP-CI-01 One CI per project

The option in `project.yml` is the only one that builds this project. Two of them would push two different images
under the same name. With `ci: jenkins`, for example, there are no GitHub Actions workflows.

## DEP-CI-02 CI runs the project's scripts

Every step is a script or command that also works on a laptop: `verify.sh`, `build.sh`, `scan.sh`, `e2e.sh`, `push.sh`,
`upload-source-maps.sh`, `tag-images.sh`. The CI's own file has only the order and the credentials.

## DEP-CI-03 What runs when

| Step | Every pushed branch | `main` | Release tag `vX.Y.Z` |
|---|---|---|---|
| Install | ✅ | ✅ | |
| Secret scan, gitleaks (SEC-SECRET-03): the branch's commits; the whole history on `main` | ✅ | ✅ | |
| Dependency vulnerabilities and licenses, Trivy (SEC-DEP-01, 04) | ✅ | ✅ | |
| Lint, including doc-comment linters | ✅ | ✅ | |
| Unit, integration and contract tests | ✅ | ✅ | |
| Redocly lint, `oasdiff breaking` (API-CHK) | ✅ | ✅ | |
| Build images, then scan them with Trivy before pushing (SEC-DEP-02) | | ✅ | |
| E2E tests against those images, before pushing (TEST-RUN-02) | | ✅ | |
| Push `<git-sha>` and `latest` | | ✅ | |
| Upload the source maps of web apps to GlitchTip (`upload-source-maps.sh`, OBS-FE-05) | | ✅ | |
| Give the images of that commit the tag `<version>` (`tag-images.sh`, DEP-IMG-03) | | | ✅ |
| Publish packages whose version isn't in their [package registry](../package-registry/index.md) yet (DEP-PKG-03) | | | ✅ |

- **DEP-CI-03a** A release tag builds and tests nothing. Its commit was already built, tested and scanned on
  `main` ([REL-MAKE-03](../../rules/releases/making-a-release.md)).
- **DEP-CI-03b** Changes are checked locally before they are merged (QUAL-REV-02). CI on `main` is the safety net,
  and a red `main` is fixed before anything else.
- **DEP-CI-03c** [`guide check`](../../project-file.md#enforcement) isn't in the table: the tool is a private package, and a CI server has no login to install
  it and uses `verify.sh --skip-guide`. It runs on your own computer, in `verify.sh` before every merge (QUAL-REV-02). With `ci: local`,
  `release.sh` runs it too.

## DEP-CI-04 Build what changed

In a monorepo, lint, tests and image builds on a branch SHOULD run only for apps and packages affected by the
change (Turborepo `--filter=...[origin/main]`). On `main`, everything runs.

## DEP-CI-05 Credentials stay in the CI's own store

Registry and other credentials live in the store that the CI has for them, and are used by name. They are never
written to files in the workspace or printed in logs.

The CI gives them to the scripts as environment variables, with the names in `.env.registry.example` and
`.env.packages.example`, and `SENTRY_URL` and `SENTRY_AUTH_TOKEN` for the source maps (OBS-FE-05). The scripts then log in by themselves. On your own computer, the same names are in
`.env.registry` and `.env.packages`, which are never in git.

## DEP-CI-06 CI never deploys

CI stops after pushing images and publishing libraries. Deploying is a person's decision, as the app's
[deployment](../deployment/index.md) option says.

## Enforcement

`guide check` fails when the CI's own file is missing (`Jenkinsfile`, `.github/workflows/ci.yml`, `.forgejo/workflows/ci.yml` or `scripts/release.sh`), or when there is
a second CI next to it.
