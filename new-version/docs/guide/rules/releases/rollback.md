# Rollback

Part of [Releases](index.md).

A rollback puts the last good release back quickly, so users stop being affected while the real
problem is fixed afterwards.

## DEP-ROLL-01 A rollback deploys the previous version again

For apps on a server:

1. Set production's `IMAGE_TAG` to the previous release (the second version in `CHANGELOG.md`). With
   Coolify and your own registry, `guide deployments` shows what runs now, and which images are there.
2. Deploy, as the app's [deployment](../../choices/deployment/index.md) option says.
3. `migrate` runs with the old image and does nothing (DEP-MIG-05); the apps start on the old
   version.
4. Check the health checks and the app.

Apps that are only files go back as their deployment option says. `IMAGE_TAG` is one number for everything on the
server, so look first whether the problem is there at all.

## DEP-ROLL-02 Only images go back

| What | Rolled back? |
|---|---|
| App images | Yes |
| Database schema | Never: expand → contract keeps it compatible (DEP-MIG-03) |
| Database data | Only when it's corrupted, by restoring a backup ([backups](../backups/index.md)) |

## DEP-ROLL-03 Roll back first, fix forward after

- When a new release hurts users, roll back first; don't debug on production.
- Fix forward (ship a new release instead) only when rolling back is impossible, for example a
  contract step already removed something, or the fix is a one-line config change.

## DEP-ROLL-04 The rollback runbook

The steps, with the commands of the project, are in `docs/runbooks/production-down.md` under *It began after a deploy*
([PROD-DOWN-01](../production/production-down.md)). Until December 2026, this rule asked for a file for each app, `<app>-rollback.md`.
