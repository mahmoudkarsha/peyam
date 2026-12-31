# Package registry

**Choice, per library and command-line tool.** Where the package is published. Setting: `package-registry:` of each
`library` and `cli` in [`project.yml`](../../project-file.md).

| Option | Who can install it | For |
|---|---|---|
| `none` (default) | Nobody: only this repo uses it | All stacks |
| `forgejo` | Your own projects | All stacks |
| `github-packages` | Your own projects | TypeScript, Java |
| `npm` | Everybody | TypeScript |
| `pypi` | Everybody | Python |
| `maven-central` | Everybody | Java |
| `pub-dev` | Everybody | Dart and Flutter |

Docker images have their own choice: [image registry](../registry/index.md).

## How it works

Inside one repo, apps import a package directly from its folder. Nothing is published, and that is enough for most packages.

A package has to be published when **another repo** wants to use it. Each language has its own tool for that, and each tool has a
public registry that it uses **unless you tell it otherwise**: npmjs.com, PyPI, Maven Central, pub.dev. That is the danger. One
`npm publish` in the wrong folder, and private code is public for everybody. So each package says in its own file where it may
go, and `guide check` compares that with `project.yml`.

```mermaid
flowchart LR
  pkg["packages/kit"] -->|"import, same repo"| app["apps/api"]
  pkg -->|"release tag"| private["Private registry"] --> other["Your other projects"]
  pkg -->|"release tag, and a person agrees"| public["Public registry"] --> everybody["Everybody"]
```

The second difference is time. In a private registry, a mistake can be deleted. In a public one, **a version is there
forever**: others may already depend on it, so the registries don't let you replace it, and hardly let you remove it.

## DEP-PKG-01 One place per package

- **DEP-PKG-01a** A package that only its own repo uses has `package-registry: none`. Publishing "just in case" creates
  versions that somebody has to look after.
- **DEP-PKG-01b** Packages of one project can go to different places. An SDK for customers can be on npm, while the UI
  kit is on your Forgejo.

## DEP-PKG-02 The package's own file allows only that place

| Stack | File | `none` | Private registry | Public registry |
|---|---|---|---|---|
| TypeScript | `package.json` | `"private": true` | `publishConfig.registry` | `publishConfig` with npm's registry and `"access": "public"` |
| Python | `pyproject.toml` | Classifier `Private :: Do Not Upload` | The same classifier, and `publish-url` | No such classifier |
| Dart, Flutter | `pubspec.yaml` | `publish_to: none` | `publish_to: <address>` | No `publish_to` |
| Java | `build.gradle.kts` | No `maven-publish` plugin | Only that repository under `publishing` | The Maven Central plugin |

PyPI refuses every package with a classifier that starts with `Private ::`. A private registry accepts it, so it stays there
as a safety net.

## DEP-PKG-03 A version is published once, from a release

- **DEP-PKG-03a** Packages are published from the commit of a release tag, with the version in their own file (REL-VER-05).
  A package whose version is already in the registry is skipped.
- **DEP-PKG-03b** A published version is never replaced, also where the registry would let you delete it first. A mistake is
  fixed in the next version.
- **DEP-PKG-03c** For a private registry, the CI publishes. For a public one, a person has the last word where the registry
  offers that: each option's page says how.

## DEP-PKG-04 Before the first public version

- The package has a `LICENSE` file, and its license is in its own file too. Without a license, nobody may use it.
- Look at what is inside before it goes out. Each option's page has the command. No secrets, internal addresses, test data
  or source code that should stay private.
- The name is free, and belongs to the project's account or organization, not to a person who may leave.
- Every account that may publish has two-factor authentication.

## DEP-PKG-05 Tokens

- **DEP-PKG-05a** A token to publish is in the CI's store (DEP-CI-05), or in `.env.packages` on your computer. It is limited to these packages where the registry allows
  it, and has an end date.
- **DEP-PKG-05b** The repo contains only the **name** of the variable, such as `${NPM_TOKEN}`, never the token.
- **DEP-PKG-05c** Projects that only install from a private registry use another token, which can only read. In a Docker build it
  is a secret mount (SEC-SECRET-04b).

## DEP-PKG-06 One script publishes

`scripts/publish.sh` reads `project.yml`, and publishes each package to its own registry. Every registry has a small script in
`scripts/publish/`, and only those that the project uses are copied.

```bash
cp .env.packages.example .env.packages    # fill in what your packages use
scripts/publish.sh                        # or one: scripts/publish.sh packages/kit
```

| Registry | Settings | What happens |
|---|---|---|
| `forgejo` | `FORGEJO_USER`, `FORGEJO_TOKEN` | Published |
| `github-packages` | `GITHUB_PACKAGES_USER`, `GITHUB_PACKAGES_TOKEN` | Published |
| `npm` | `NPM_TOKEN` | Waits until a person approves it on npmjs.com |
| `pypi` | `PYPI_TOKEN` | Asks first, then published. Without a person to answer, it needs `--yes` |
| `maven-central` | `MAVEN_CENTRAL_USERNAME`, `MAVEN_CENTRAL_PASSWORD`, `SIGNING_KEY_FILE`, `SIGNING_KEY_PASSWORD` | Waits until a person clicks **Publish** |
| `pub-dev` | None | A person runs it, and logs in with the browser |

With `--skip-login`, the tools use the login they already have, and no settings are needed.

## Enforcement

`guide check` fails when a package's `package.json`, `pyproject.toml` or `pubspec.yaml` doesn't match its
`package-registry` (DEP-PKG-02). Java is checked in review: Gradle publishes only to repositories that the build file names.
