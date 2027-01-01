---
last-reviewed: YYYY-MM-DD
---

# Redis: restore a backup

The data in Redis is wrong or gone, and comes back from a backup ([how it works](../guide/rules/backups/index.md)).

## Trigger

- People say that data is missing or wrong, for everybody and not for one person.
- A migration or a script damaged data.

Is the whole server gone? Then follow [server-lost.md](server-lost.md) instead. It has these steps too.

## Impact

SEV1 ([PROD-DOWN-02](../guide/rules/production/production-down.md)). A restore **replaces everything**: what people did after the backup is lost, usually up to 24 hours. And the app is off
while it runs.

So first ask whether it is needed. Are a few rows wrong, and is the rest fine? Then a correction by hand loses less.

**Are you an AI agent?** Prepare the commands and read the answers. A person starts the restore ([PROD-DOWN-04](../guide/rules/production/production-down.md)).

## Diagnosis

The commands that start with `docker` run on the server, and `guide` on your computer, in the project's folder. Paste this first on the server, with the _Coolify ID_ that
`guide coolify peyam/production/peyam` shows:

```bash
app=paste-the-coolify-id-here
in_app() { docker ps -aq --filter "label=com.docker.compose.project=$app" --filter "label=com.docker.compose.service=$1"; }
apps() { for part in api api-realtime api-worker; do in_app $part; done; }
```

1. Find out **when** it began: the time of a release, of a script, or of the first complaint. You need a backup from before it.
2. See which backups there are. The time is in each name, in UTC. In each folder, the newest is first:

   ```bash
   docker exec -it $(in_app redis-store-backup) backup list --from s3
   ```

## Mitigation

1. Stop the apps, so nobody writes any more:

   ```bash
   docker stop $(apps)
   ```

2. Keep what is there now, damaged or not. It is the way back when the restore was a mistake. It fails when the database is broken: then go on.

   ```bash
   docker exec -it $(in_app redis-store-backup) backup --once --to local
   ```

3. Restore. `latest` is the newest daily backup. For an older one, write its name from the list instead, such as `daily/…`. It ends with `restore finished`.
   Does it say `restore refused`, because there is a newer backup by hand? Then write the name of the one you want ([DEP-BAK-10g](../guide/rules/backups/index.md)).

   ```bash
   docker exec -it $(in_app redis-store-backup) backup restore latest --from s3 --confirm redis-store   # asks for MEMORY_ADMIN_PASSWORD
   ```

   Jobs that were waiting at the time of the backup run again now. Is that bad, because emails would go out twice? Then don't restore
   ([DATA-MEM-07](../guide/choices/database/in-memory/index.md)).

4. Start everything. Newer migrations run first, by themselves:

   ```bash
   guide coolify redeploy peyam/production/peyam
   ```

It worked when you can log in, and see the data that was missing. Then tell the clients **from when to when** work is lost
([message](production-down.md#5-tell-the-clients)).

## Escalation

- The restore fails twice, or no backup is old enough: stop, and change nothing more. Call the person who decides for peyam. Their name
  and number belong here, before you go live.
- Personal data was changed or read by a stranger: that is a break-in, with steps of its own ([server-lost.md](server-lost.md#somebody-broke-in)).

## Notes

Practise it every quarter in an empty place, never in production, and set `last-reviewed` ([DEP-BAK-10f](../guide/rules/backups/index.md)).
