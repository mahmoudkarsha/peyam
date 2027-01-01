---
last-reviewed: 2027-01-01
---

# Postgres: restore a backup

The data in Postgres is wrong or gone, and comes back from a backup ([how it works](../guide/rules/backups/index.md)).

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
`guide coolify newstarters-talk/production/newstarters-talk` shows:

```bash
app=paste-the-coolify-id-here
in_app() { docker ps -aq --filter "label=com.docker.compose.project=$app" --filter "label=com.docker.compose.service=$1"; }
apps() { for part in api api-realtime api-worker; do in_app $part; done; }
```

1. Find out **when** it began: the time of a release, of a script, or of the first complaint. You need a backup from before it.
2. See which backups there are. The time is in each name, in UTC. In each folder, the newest is first:

   ```bash
   docker exec -it $(in_app postgres-backup) backup list --from s3
   ```

## Mitigation

1. Stop the apps, so nobody writes any more. `api`, `api-realtime` and `api-worker` are three containers of the same program, and each of them writes:

   ```bash
   docker stop $(apps)
   ```

   A backup that runs at this moment holds the database open, and the restore fails. The nightly one starts at 03:00 UTC: wait until it is done.

2. Keep what is there now, damaged or not. It is the way back when the restore was a mistake. It fails when the database is broken: then go on.

   ```bash
   docker exec -it $(in_app postgres-backup) backup --once --to local
   ```

3. Save the list of people who were deleted, because the restore brings them back ([SEC-PII-05g](../guide/rules/security/personal-data.md)). It is the table `authentication.erasures`.
   It stays in the folder where you are. An empty file is fine: nobody was deleted.

   ```bash
   docker exec $(in_app postgres) psql -U postgres -d peyam -c "copy authentication.erasures to stdout csv" > erased-peyam.csv
   ```

4. Restore. `latest` is the newest daily backup. For an older one, write its name from the list instead, such as `daily/…`. It ends with `restore finished`.
   Does it say `restore refused`, because there is a newer backup by hand? Then write the name of the one you want ([DEP-BAK-10g](../guide/rules/backups/index.md)).

   ```bash
   docker exec -it $(in_app postgres-backup) backup restore latest --from s3 --confirm peyam   # asks for POSTGRES_PASSWORD
   ```

   | It says                             | Then                                                                                                                                                                               |
   | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `password authentication failed`    | Nothing was changed. Try again with the right password                                                                                                                             |
   | `other sessions using the database` | Nothing was changed. An app still runs, or a backup: step 1                                                                                                                        |
   | `destination s3 needs …`            | This server has no copy outside (`REMOTE_BACKUP_OFF`). Write `--from local` instead of `s3`, and the name from `backup list --from local`: since step 2, `latest` is refused there |

5. Start everything. Newer migrations run first, by themselves:

   ```bash
   guide coolify redeploy newstarters-talk/production/newstarters-talk
   ```

6. Delete the people on the saved list again. Each line has the ID of an account first. `there is no such account` means that this one is gone already. Then delete the list.

   ```bash
   docker exec -it $(in_app api) node dist/scripts/delete-account.js paste-the-id-here
   ```

7. Look whether the data is there. The tables have a size, not all of them 8 kB:

   ```bash
   docker exec -it $(in_app postgres) psql -U postgres -d peyam -c "select schemaname, relname, pg_size_pretty(pg_total_relation_size(relid)) from pg_stat_user_tables order by pg_total_relation_size(relid) desc limit 10"
   ```

**The files come from another backup.** A file or a recording that was deleted after the backup of the database is gone, but its row is back. Its link
then answers "not found". That is right: don't bring the file back for it.

It worked when you can log in, and see the data that was missing. Then tell the clients **from when to when** work is lost
([message](production-down.md#5-tell-the-clients)).

## Escalation

- The restore fails twice, or no backup is old enough: stop, and change nothing more. Call the person who decides for Talk. Their name
  and number belong here, before you go live.
- Personal data was changed or read by a stranger: that is a break-in, with steps of its own ([server-lost.md](server-lost.md#somebody-broke-in)).

## Notes

Followed on 2027-01-01 in a full stack on a computer, with a second storage as the bucket and little data: messages that were deleted after the backup came
back, a person who was deleted after it was deleted again, and logins, files and the separation of the organizations worked. The restore took 5 seconds,
all steps about a minute. Not tried: `guide coolify`, and a large database.

Practise it every quarter in an empty place, never in production, and set `last-reviewed` ([DEP-BAK-10f](../guide/rules/backups/index.md)).
