# Dependency and Image Scanning

Part of [Security](index.md). Which libraries may be added, and how versions are locked and
updated, is in [TECH-DEP](../tech-stack/dependencies.md).

## How it works

### Most of the code we ship isn't ours

A typical app is a few thousand lines of our code on top of hundreds of libraries, and each library
brings its own: these are **transitive** dependencies. A NestJS app easily has 800 packages in
`pnpm-lock.yaml`, and its container image adds an operating system with a few hundred more (the
Debian or Alpine packages under Node, Python or the JVM). A security hole in any of them is a hole
in our app, even if our code never calls the broken function directly.

### Vulnerabilities are public and numbered

When someone finds a hole in a published package, it gets an ID, usually a **CVE**
(`CVE-2021-23337`), or a GitHub advisory ID (`GHSA-…`). The record says:

| Field | Meaning | Example |
|---|---|---|
| Affected versions | Which versions have the hole | `lodash < 4.17.21` |
| Fixed version | The first version without it, if one exists | `4.17.21` |
| Severity | How bad it is, from its CVSS score (0–10) | `LOW`, `MEDIUM`, `HIGH` (7.0–8.9), `CRITICAL` (9.0–10) |

Attackers read the same records, and automated scanners try known holes against every server on
the internet within days of publication. So the question isn't *whether* someone will try a known
hole, but *how fast* we remove it.

### What a scanner does

A scanner reads the **exact versions** we ship, from the lockfiles (`pnpm-lock.yaml`, `uv.lock`,
`gradle.lockfile`, `pubspec.lock`) and from the packages inside an image, and compares them with a
database of all known vulnerabilities. It doesn't run the code; it matches names and versions. That
makes it fast and reliable, but it can't tell whether our app actually reaches the vulnerable
function, which is why exceptions exist (SEC-DEP-05).

We use **[Trivy](https://trivy.dev/)**: one free tool that reads the lockfiles of all four
languages, container images (operating system and language packages together) and licenses.

### Why both the repo and the image

| Scan | Finds | Misses |
|---|---|---|
| Lockfiles (`trivy fs`) | Holes in our libraries, before anything is built; fast, runs on every branch and locally | The operating system and runtime in the image |
| Image (`trivy image`) | Everything that will actually run: OS packages, the runtime (Node, Python, the JVM), and our libraries again | Nothing that ships; but it only exists after the build |

The image scan is the one that matters for production. The lockfile scan finds the same library
problems earlier and cheaper.

### Why only "fixable" findings fail the build

Many findings have no fixed version yet. Failing the build on those blocks every release while
leaving us nothing to do. So the build fails only on `HIGH` and `CRITICAL` findings **that have a
fix**: then the action is always clear (upgrade), and the build turns green again once it's done.
Unfixed findings are still listed in the report. As soon as a fix appears, the next build fails, and
somebody has to look.

### Licenses

Every library comes with a license saying how we may use it. Most are **permissive** (MIT,
Apache-2.0, BSD, ISC): use it, keep the notice. Some are **copyleft**: GPL requires the source of
the whole program to be released when it is distributed (a mobile app counts), and AGPL extends
that to programs offered over a network (a web app counts). A library with no license at all may
not legally be used. A license check catches these when a dependency is added, not after release.

## SEC-DEP-01 Lockfiles are scanned on every branch

`scripts/scan.sh deps` ([template](../../../../scripts/scan.sh)) runs:

```sh
trivy fs --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 --ignorefile .trivyignore.yaml .
```

- **SEC-DEP-01a** CI runs it on every build (DEP-CI-03), before the tests.
- **SEC-DEP-01b** `scripts/verify.sh` runs it too, so a problem shows before the branch is merged
  (QUAL-REV).
- **SEC-DEP-01c** A finding fails the build. The fix is to upgrade the package (for a transitive
  one, the direct dependency that pulls it in, or an override: `pnpm.overrides`, a constraint in
  `pyproject.toml`, a Gradle `constraints` block).

## SEC-DEP-02 Images are scanned before they are pushed

`scripts/scan.sh images` runs, for every app image:

```sh
trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 --ignorefile .trivyignore.yaml "${IMAGE_PREFIX}api:$IMAGE_TAG"
```

- **SEC-DEP-02a** In CI, every image is scanned after `build.sh` and before `push.sh`
  (DEP-IMG): a vulnerable image never reaches the registry, so it can't be deployed.
- **SEC-DEP-02b** Base images are slim and pinned (DEP-IMG-01, 05): fewer OS packages means fewer
  findings. When an OS finding has a fix, the base image tag is updated. Base images often lag
  behind their own distribution, so a Dockerfile may also install the pending updates
  (`RUN apk upgrade --no-cache`), as our database images do (DEP-DB-02c).

## SEC-DEP-03 Images that are already running are scanned again

New vulnerabilities are published every day for versions we already run, also when nobody builds anything. So once a
week, the images that production runs (its `IMAGE_TAG`, DEP-SRV-03) are scanned again, on a computer that is logged in to the
registry. A `CRITICAL` with a fix starts a release under SEC-DEP-06.

```sh
IMAGE_TAG=3f9c2b7a1d04 scripts/scan.sh images
```

It fails when there is a finding. The guide's CI files don't have a job for this. A project MAY add one that runs this line on a schedule, and then the CI sends its usual message.

## SEC-DEP-04 Licenses are checked against the allowed list

The allowed licenses are those of TECH-DEP-01. Trivy treats them as allowed through
`trivy.yaml` at the repo root ([template](../../../../trivy.yaml)); any other license, including an unknown or missing one, fails:

```yaml
# trivy.yaml: license policy (SEC-DEP-04). Allowed licenses are "ignored"; anything else is a finding.
license:
  ignored: [MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, ISC, MPL-2.0]
```

```sh
trivy fs --config trivy.yaml --scanners license --severity UNKNOWN,LOW,MEDIUM,HIGH,CRITICAL --exit-code 1 .
```

- **SEC-DEP-04a** It runs where the lockfile scan runs (SEC-DEP-01), after dependencies are
  installed: Trivy reads JavaScript licenses from `node_modules`.
- **SEC-DEP-04b** A package with an unusual license that is fine for us (`Unlicense`,
  `CC0-1.0`) is added to the list in an ADR (TECH-DEP-01), not ignored per package.

## SEC-DEP-05 Exceptions expire

When a finding can't be fixed in time, or doesn't apply to us (the vulnerable function is never
called), it goes into `.trivyignore.yaml` with a reason and an end date:

```yaml
vulnerabilities:
  - id: CVE-2024-12345
    paths: ["pnpm-lock.yaml"]          # where it was found; leave out to ignore it everywhere
    statement: >-
      Only affects the XML parser's DTD mode, which we never enable (checked in src/shared/xml).
    expired_at: 2027-03-01
```

- **SEC-DEP-05a** Trivy reads this file only when it is named with `--ignorefile .trivyignore.yaml`;
  `scan.sh` does that. A plain `.trivyignore` (no reasons, no dates) is not used.
- **SEC-DEP-05b** Every entry has `statement` (why) and `expired_at` (at most 90 days ahead). After
  that date Trivy reports the finding again and the build fails until someone fixes it or renews
  the entry with a new reason.
- **SEC-DEP-05c** `CRITICAL` findings are not ignored because they are inconvenient; only when they
  don't apply, and the statement says how that was checked.

## SEC-DEP-06 How fast fixes are shipped

The scans above find what has to be fixed, in libraries and in base images (DEP-IMG-05). The time starts when a scan reports it:

| Severity (with a fix) | Merged and released within |
|---|---|
| `CRITICAL` | 2 days |
| `HIGH` | 7 days |
| `MEDIUM`, `LOW` | The next normal update (TECH-DEP-03b) |

## SEC-DEP-07 Where each check runs

| Check | Pre-commit | `verify.sh` | CI, every branch | CI, `main` | Once a week, by hand |
|---|---|---|---|---|---|
| Lockfile vulnerabilities (SEC-DEP-01) | | ✅ | ✅ | ✅ | |
| Licenses (SEC-DEP-04) | | ✅ | ✅ | ✅ | |
| Image before push (SEC-DEP-02) | | | | ✅ | |
| Deployed images (SEC-DEP-03) | | | | | ✅ |

*Checked with Trivy 0.77:*

- *A lockfile with `lodash` 4.17.15 and `axios` 0.21.0 gave 15 fixable `HIGH` findings and exit
  code 1.*
- *A `.trivyignore.yaml` entry hid its finding with a future `expired_at` and stopped hiding it
  after the date. Without `--ignorefile`, the file was not read at all.*
- *The license policy passed MIT and MPL-2.0 and failed a GPL-3.0 and an unknown license.*
- *`scan.sh images` found fixable `HIGH` findings in both the Alpine packages and the Go binary of
  the current `caddy:2-alpine`. That is a real case of SEC-DEP-02b: such a base image is blocked
  until its maintainers publish a fixed tag.*

