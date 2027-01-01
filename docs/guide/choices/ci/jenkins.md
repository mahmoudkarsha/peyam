# CI: Jenkins

Part of [CI](index.md). The option `jenkins`: how your own Jenkins server does what the CI rules ask.

## How it works

Jenkins runs on a server of yours. You give it the address of the git repo once, as a **multibranch pipeline**. From then on it looks for
branches and tags, and does for each of them what the `Jenkinsfile` in it says. The work happens on an **agent**: a computer with Docker and
the project's languages, often the same server.

```mermaid
flowchart LR
  branch["Push to a branch"] --> check1["Check"]
  main["Push to main"] --> check2["Check"] --> images["Build, scan,<br/>E2E tests, push"] --> registry["Registry"]
  tag["Tag v1.5.0"] --> release["Release images:<br/>add the version"] --> registry
```

When a stage fails, the ones after it don't run. So an image with a known hole, or one that fails an E2E test, is never pushed.

**Choose it** when your registry is in a private network, or when the builds should cost nothing extra. **Its price** is a server that
somebody updates, because Jenkins and its plugins get security fixes often.

## DEP-JENKINS-01 `Jenkinsfile` at the root

`guide update` writes a declarative `Jenkinsfile` with the stages that the project needs. There are no
workflows in `.github/` (DEP-CI-01).

| Stage | Runs for | Is there when |
|---|---|---|
| Clean | Everything | Always. The agent keeps the folder between builds |
| Install | Branches | The project has a TypeScript app |
| Check | Branches | Always: `scripts/verify.sh` |
| SonarQube | `main` | `sonarqube` is `ci` or `both` |
| Build images, Scan images, E2E tests, Push images | `main` | An app runs on a server of ours |
| Release images | Tags | The same |
| Upload source maps | `main` | A web app runs on a server of ours, and errors go to GlitchTip (OBS-FE-05) |
| Publish packages | Tags | A library has a [package registry](../package-registry/index.md) that a CI may publish to |

- **DEP-JENKINS-01a** A stage runs a script. Shell code in the `Jenkinsfile` can't be tried on a laptop (DEP-CI-02).
- **DEP-JENKINS-01b** A login is given only to the stage that uses it. *Check* has none, and it runs the code of every dependency.
- **DEP-JENKINS-01c** A project MAY change the file. Then `guide update` leaves it alone, and `guide show Jenkinsfile` prints the guide's version.

## DEP-JENKINS-02 Release tags start a build

A multibranch pipeline doesn't build tags by itself. In the job's settings:

1. Under **Branch Sources**, add the behaviour **Discover tags**.
2. With the plugin [Basic Branch Build Strategies](https://plugins.jenkins.io/basic-branch-build-strategies/), add
   two build strategies: **Tags**, so a new tag is built automatically, and **Named Branches** with the wildcard `*`. With only the
   first, Jenkins stops building branches.

Without the plugin, open the tag in Jenkins and click **Build Now**. When a new tag isn't listed yet, click
**Scan Multibranch Pipeline Now** first.

## DEP-JENKINS-03 What the agent needs

- Linux with bash, git, and Docker with Buildx.
- gitleaks, Trivy, and oasdiff when the project has an API.
- The languages of the project: Node with pnpm, uv, a JDK, or Flutter.
- All branches of the repo, because `verify.sh` compares a branch with `main`. With **Git** as the branch source that is normal. With **GitHub** as
  the source, add the behaviour **Specify ref specs** with `+refs/heads/*:refs/remotes/@{remote}/*`.

The `guide` tool is a private package and Jenkins has no login for it, so the pipeline uses `--skip-guide`. That also leaves out the limits that only this tool checks: coverage,
copied code and the length of test files. So run `scripts/verify.sh` on your own computer before every merge (QUAL-REV-02).

## DEP-JENKINS-04 Credentials

They are in Jenkins under **Manage Jenkins → Credentials**, and the `Jenkinsfile` has only their ID:

| ID | Kind | For |
|---|---|---|
| `registry` | Username with password | Pushing images |
| `sonarqube` | Secret text | The token of the SonarQube project |
| `glitchtip` | Secret text | Uploading source maps: a token of GlitchTip with the scope `project:releases` |
| `forgejo`, `github-packages`, `maven-central` | Username with password | Publishing packages |
| `npm`, `signing-key-password` | Secret text | Publishing packages |
| `signing-key` | Secret file | Signing packages for Maven Central |

What isn't secret is a global variable, under **Manage Jenkins → System → Global properties**: `REGISTRY_HOST` or `REGISTRY_OWNER`, whichever
`.env.registry.example` has, `SONAR_HOST_URL`, and `SENTRY_URL`, the address of GlitchTip. Set `SENTRY_URL` only together with the credential
`glitchtip`: without it, the stage says that it uploaded nothing.

## Enforcement

`guide check` fails when there is no root `Jenkinsfile`, or when `.github/workflows/` contains workflow files.

*Checked on a real Jenkins server with this pipeline and stand-ins for the scripts, which were tested before with a real registry:*

- *A branch was only checked. `main` was also built, scanned, tried and pushed, in this order. A tag was only released.*
- *After a failed check, no other stage ran. Each login was there only in its own stage.*
- *With only the strategy **Tags**, no branch was built. Not run: SonarQube's scanner, the upload of source maps, and GitHub as the branch source.*
