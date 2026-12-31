# Security

Rules that keep any project safe, whatever it does. How users log in is a choice of
its own: [authentication](../../choices/authentication/index.md). What they may do is
[authorization](../../choices/authorization/index.md).

## Contents

| # | File | Covers | Rules |
|---|---|---|---|
| 1 | [Secrets](secrets.md) | What a secret is, where it lives, catching leaks, rotation | SEC-SECRET-* |
| 2 | [Input and output safety](input-and-output.md) | Validation, mass assignment, injection, XSS, uploads, SSRF, error leaks | SEC-IO-* |
| 3 | [HTTP security](http.md) | HTTPS, security headers, CSP, CORS, cookies, CSRF, rate limits | SEC-HTTP-* |
| 4 | [Dependency and image scanning](dependency-scanning.md) | How scanning works, lockfiles, images, licenses, exceptions, fix times | SEC-DEP-* |
| 5 | [Calls between services](service-calls.md) | Private networks, who is calling, one credential per caller | SEC-CALL-* |
| 6 | [Personal data](personal-data.md) | What counts, the project's list, field encryption, retention, erasure, export, third parties, a leak | SEC-PII-* |
| 7 | [Security events](security-events.md) | What every backend logs so that somebody can see an attack | SEC-EVENT-* |

Whether the gateway also looks for attacks is a choice: [attack detection](../../choices/attack-detection/index.md).

## Templates

| Template | Copy to | Does |
|---|---|---|
| [trivy.yaml](../../../../trivy.yaml) | `trivy.yaml` | The allowed licenses (SEC-DEP-04) |
| [gitleaks.toml](../../../../.gitleaks.toml) | `.gitleaks.toml`, once | What the search for secrets passes over (SEC-SECRET-03a) |
| [scripts/scan.sh](../../../../scripts/scan.sh) | `scripts/scan.sh` | Lockfile, license and image scans (SEC-DEP-01, 02, 04) |
| [personal-data.md](templates/personal-data.md) | `docs/personal-data.md` | The project's list of personal data and third parties (SEC-PII-01) |

## Enforcement

| Check | Where |
|---|---|
| gitleaks on staged files | Pre-commit hook (QUAL-HOOK-01) |
| gitleaks on the branch's commits, and the whole history on `main` | CI, every build (DEP-CI-03) |
| `process.env` outside the config module | oxlint (SEC-SECRET-05) |
| `eval`, `dangerouslySetInnerHTML`, string-built SQL, shell calls | oxlint, Ruff `S` (SEC-IO-08) |
| Vulnerable dependencies, licenses, images | Trivy in `verify.sh` and CI (SEC-DEP-07) |
| `Personal data:` line in every feature README, `docs/personal-data.md` when any feature holds some | `guide check` (SEC-PII-01, 02) |
| Backends in different places have an ADR about authentication | `guide check` (SEC-CALL-02) |
| Somebody asks for what isn't theirs, and the app logs it | A test (SEC-EVENT-03c) |
| [Attack detection](../../choices/attack-detection/index.md) is still on, and logs nothing of what was found | `guide check` (ATTACK-DETECT-01, 02, 06, ATTACK-LOG-01) |
| Erasure leaves nothing behind | A test (SEC-PII-05f) |
| The rest | Review (QUAL-REV) |
