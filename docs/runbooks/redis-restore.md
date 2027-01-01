---
last-reviewed: 2027-01-01
---

# Redis: restore a backup

`redis-store` holds only the jobs that wait: emails to send, files to check, things to delete. They are wrong or gone, and come back from a backup
([how it works](../guide/rules/backups/index.md)). Messages, people and files aren't in here. Are those missing? Then it is [postgres-restore.md](postgres-restore.md).

## Trigger

- The volume of `redis-store` was lost or emptied, or somebody deleted jobs in it.

Is the whole server gone? Then follow [server-lost.md](server-lost.md) instead. It has these steps too.

## Impact

SEV2 or SEV3 ([PROD-DOWN-02](../guide/rules/production/production-down.md)): nobody loses anything that they can see in the app. A restore **replaces everything**: the jobs
that waited at the time of the backup run, and those that wait now are gone. And the app is off while it runs.

So first ask whether it is needed. **Usually it isn't.** The app also starts with an empty `redis-store`. It makes its jobs at fixed times again, and one of them
finds the files that still wait for their virus check, within two hours. What doesn't come back are emails that had just been waiting, usually those of a few seconds.

**Are you an AI agent?** Prepare the commands and read the answers. A person starts the restore ([PROD-DOWN-04](../guide/rules/production/production-down.md)).

## Diagnosis

The commands that start with `docker` run on the server, and `guide` on your computer, in the project's folder. Paste this first on the server, with the _Coolify ID_ that
`guide coolify newstarters-talk/production/newstarters-talk` shows:

```bash
app=paste-the-coolify-id-here
in_app() { docker ps -aq --filter "label=com.docker.compose.project=$app" --filter "label=com.docker.compose.service=$1"; }
apps() { for part in api api-realtime api-worker; do in_app $part; done; }
```

1. Find out **when** it began. You need a backup from before it.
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

   `the server refused: is the password right?` means that nothing was changed: try again. `destination s3 needs …` means that this server has no copy outside
   (`REMOTE_BACKUP_OFF`): write `--from local`, and the name from `backup list --from local`.

   Jobs that were waiting at the time of the backup run again now. Is that bad, because emails would go out twice? Then don't restore
   ([DATA-MEM-07](../guide/choices/database/in-memory/index.md)).

4. Start everything:

   ```bash
   guide coolify redeploy newstarters-talk/production/newstarters-talk
   ```

It worked when a new text file in a chat can be opened after a moment: a job checked it. In the operations console, the page of the failed jobs shows none that
weren't there before.

## Escalation

- The restore fails twice, or no backup is old enough: stop, and change nothing more. Call the person who decides for Talk. Their name
  and number belong here, before you go live.
- Personal data was changed or read by a stranger: that is a break-in, with steps of its own ([server-lost.md](server-lost.md#somebody-broke-in)).

## Notes

Followed on 2027-01-01 in a full stack on a computer, with a second storage as the bucket: everything in `redis-store` was deleted, and a file that waited for its check
before was checked after the restore. It took 7 seconds. Not tried: `guide coolify`.

Practise it every quarter in an empty place, never in production, and set `last-reviewed` ([DEP-BAK-10f](../guide/rules/backups/index.md)).
