# infra

<!-- One sentence: how this project runs locally (infra/docker) and where each app is deployed. -->

## Layout

<!-- The infra/ tree, one line per file or folder, plus the scripts/ that use it. -->

```
```

## Local development

<!-- scripts/dev-up.sh and dev-down.sh, then a table of the dependencies and their local addresses (127.0.0.1 only). -->

```sh
```

## Full stack

<!-- scripts/build.sh, up.sh, down.sh; the start order (health checks, one-shot jobs); the local URLs Caddy serves. -->

```sh
```

## Servers

<!-- Where each app is deployed (deployment: in project.yml), the staging and production environments, the address of the server and the project's folder on it, their domains, which IMAGE_TAG each uses, where secrets are set. -->

## Environment variables

<!-- Variables used only by infrastructure (Caddy hosts, image prefix and tag, ports, service passwords). App variables are in each app's README. -->

| Variable | Default | Used by |
|---|---|---|
|  |  |  |

## Releases and rollback

<!-- How a release goes out (set IMAGE_TAG, start it, check), how to roll back. Link docs/runbooks/production-down.md. -->

## Backups and restore

<!-- Each backup container, its schedule and destinations (BACKUP_DIR and the remote bucket), retention if it differs from DEP-BAK-05, where BACKUP_ENCRYPTION_PASSWORD is kept, RPO and RTO, and links to docs/runbooks/<database>-restore.md and server-lost.md. -->
