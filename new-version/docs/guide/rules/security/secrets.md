# Secrets

Part of [Security](index.md). Where secrets are set on servers is in
[DEP-SRV-05](../infrastructure/servers.md); they are never logged
([OBS-LOG-06](../observability/logging.md)).

## SEC-SECRET-01 What a secret is

Anything that grants access or proves identity: passwords, API keys, access tokens, private keys,
signing and encryption keys, OTLP and registry tokens, and connection strings that contain a
password. When in doubt, it is a secret.

## SEC-SECRET-02 Never in git

- **SEC-SECRET-02a** `.env` and any file with real values, such as `.env.registry`, are in `.gitignore` (STR-02).
  `guide check` fails when git can see a file called `.env`, `.env.*` or `*.env` that doesn't end in `.example`, or an Android signing
  key (`key.properties`, `*.keystore`, `*.jks`).
- **SEC-SECRET-02b** `.env.example` is committed with every variable the app reads, a comment, and
  an empty value or a value that only works locally (`postgres://app:app@localhost:5432/app`).
- **SEC-SECRET-02c** Test fixtures use obviously fake values (`sk_test_fake`), never a real key
  "just for the test".

## SEC-SECRET-03 Leaks are caught before they land

[gitleaks](https://github.com/gitleaks/gitleaks) scans for secrets in three places:

| Where | Command | Scans |
|---|---|---|
| Pre-commit hook | `gitleaks git --pre-commit --staged --redact` | The staged changes |
| CI, every branch | `gitleaks git --redact --log-opts="origin/main..HEAD"` | The branch's commits |
| CI, `main` | `gitleaks git --redact` | The whole history |

The first one is the job `secrets` in `lefthook.yml` ([QUAL-HOOK-01](../code-quality/pre-commit-hook.md)).

- **SEC-SECRET-03a** A finding fails the commit and the build. A false positive is allowed with a
  `gitleaks:allow` comment on that line, or a path in `.gitleaks.toml`'s allowlist, with the reason
  in a comment next to it. A path passes over the whole file: when a file only has some lines that look like keys, allow the form of
  those lines instead, as the example in [the template](../../../../.gitleaks.toml) does.
- **SEC-SECRET-03b** The hook is never skipped (QUAL-HOOK-03); CI is the net for anything
  that got past it.

## SEC-SECRET-04 Secrets arrive at runtime

- **SEC-SECRET-04a** Images contain no secrets: not in the Dockerfile, not as a build argument
  (build arguments stay in the image's history), not in a copied file. Secrets reach a container
  only as environment variables (DEP-SRV-05, DEP-LOCAL-05).
- **SEC-SECRET-04b** A build step that needs a secret (a private package registry) uses a BuildKit
  secret mount (`RUN --mount=type=secret,id=npm_token …`), which never lands in a layer.
- **SEC-SECRET-04c** React and Flutter builds contain no secrets. Everything in a web bundle or an
  app binary can be read by anyone. Public identifiers are fine (the GlitchTip DSN, an OAuth client
  ID, a maps key restricted by domain); anything that grants access goes through a backend.

## SEC-SECRET-05 Read once, at startup

- **SEC-SECRET-05a** Each backend reads its environment in one config module at startup, validates
  it, and fails to start if a required value is missing or malformed:

  | Stack | Config module |
  |---|---|
  | NestJS | `@nestjs/config` with a `validate` function using class-validator (as requests, TECH-LIB-01), in `src/config/` |
  | FastAPI | A `pydantic-settings` `Settings` class, in `src/<package>/config.py` |
  | Spring Boot | `@ConfigurationProperties` records with `@Validated` |

- **SEC-SECRET-05b** Feature code gets values from the config object (by injection), never from
  `process.env`, `os.environ` or `System.getenv`. In TypeScript this is a lint rule outside
  `src/config/`:

  ```ts
  "node/no-process-env": "error", // with an exception for src/config/
  ```

  It is in [`oxlint.base.ts`](../../../../oxlint.base.ts).

- **SEC-SECRET-05c** Config objects that hold secrets never print them: their string form hides
  the value (Pydantic `SecretStr`, a `toString()` that masks), so a logged config shows `**********`.

## SEC-SECRET-06 A leaked secret is rotated

When a secret reaches git, a log, a chat or any place it shouldn't:

1. **Rotate it** at once: create a new value, deploy it, revoke the old one. Deleting the commit is
   not enough; clones, forks, caches and CI logs keep it.
2. Check the provider's logs for use of the old value since it leaked.
3. If the repo is public, remove the secret from the history afterwards.
4. Write down what happened ([PROD-DOWN-06](../production/production-down.md)), and add a gitleaks rule if it wasn't
   caught.

## SEC-SECRET-07 Every secret can be rotated

Every deployed project has `docs/runbooks/secret-rotation.md` (DOC-RUN), listing each secret:

| Secret | Used by | Where it is set | How to rotate |
|---|---|---|---|
| `DB_APP_PASSWORD` | `api` | The server's variables | New password in Postgres, change the variable, start the app again, drop the old one |
| `OTLP_TOKEN` | every app | The server's variables, and those of the observability stack | OBS-INFRA-03b |

Secrets that can expire (certificates, provider tokens) list their expiry date.

*Checked with gitleaks 8.30.1: a staged file with a fake Stripe and AWS key failed the pre-commit
scan (exit 1, both found), and after the file was committed and then deleted, the history scan
still found both. The `.env.example` value above was not flagged.*
