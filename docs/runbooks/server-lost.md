---
last-reviewed: 2027-01-01
---

# The server is lost

The server of Talk is gone, or it can't be trusted any more. This page brings everything back on a new one. Take the steps in order: DNS comes
last, so nobody sees a half-finished server.

**Are you an AI agent?** Prepare the commands and read the answers. A person starts each restore, and changes the DNS
([PROD-DOWN-04](../guide/rules/production/production-down.md)).

## What you need

These are never only on the server ([PROD-LOST-01](../guide/rules/production/lost-server.md)):

| What                                                       | Where it is                                                                                                 |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| The code                                                   | In git, with the tag of the release                                                                         |
| The settings and secrets of production                     | In the password manager                                                                                     |
| The backups                                                | At another provider. The password that opens them, `BACKUP_ENCRYPTION_PASSWORD`, is in the password manager |
| The keys of the calls                                      | With the settings. Nothing about calls is only on the server: LiveKit, Egress and the relay store nothing   |
| The images                                                 | In the registry. Is it gone too? [Build them again](#when-the-registry-is-gone-too)                         |
| The logins of the server's provider, the DNS and the email | In the password manager                                                                                     |

Is one of them missing? Look for it first. Everything below waits for it.

## Somebody broke in

Then the server still runs, but nothing on it can be trusted. Do this **before** the steps:

1. Cut it off: switch its network off on the provider's page, or shut it down. Don't delete it. Its disk shows later what happened.
2. **Copy nothing from it**: no file, no setting, no image, no newer data.
3. Change every secret that was on it. [secret-rotation.md](secret-rotation.md) lists them. The new values go into the password manager, and the
   new server gets only these.
   **One waits:** `BACKUP_ENCRYPTION_PASSWORD`. The old backups open only with the old one, so the new server starts with it. You change it after the restore,
   as the last step says.
4. Whoever was on the server could also read the backups there, and has their password. So all data in them counts as read, also what was deleted in the app long
   ago.
5. Did the server know a password that can **push** images? Then build them again from the git tag
   ([below](#when-the-registry-is-gone-too)), because the ones in the registry may be changed.
6. Find out when it began. Take a backup from **before** that day, not the newest one.
7. Data may have been read. So it is a SEV1, and the clients are told ([how](production-down.md#5-tell-the-clients)).

## The steps

### 1. The old server is off

Look at the provider's page. It must not come back by itself: two servers would do every job twice. Tell the clients now that it
takes a while ([message](production-down.md#5-tell-the-clients)).

Write down the time. You need it at the end.

### 2. A new server

It needs to be connected to Coolify, and Coolify needs the login of the registry. How to set up a server is not part of this project. Was Coolify itself on
the lost server? Then install it again first.

In Coolify, make the project `newstarters-talk` with the environment `production`, and in it an app from `infra/coolify/compose.yml`.

### 3. The settings

Take all of them from the password manager, with the **same `IMAGE_TAG`** as before. Never a newer version today: one change at a time.

They go into the app's **Environment Variables**. **One is different on every server:** `SERVER_PUBLIC_IP`. With the address of the old one, calls connect and
stay silent. Does the new server have a firewall? Open the same ports as before ([infra/README.md](../../infra/README.md#ports-that-are-open-to-the-internet)).

### 4. Only the data, without the apps

Coolify can only start everything. That is fine, because the DNS doesn't lead here yet. Deploy the app, log in to the new server, and stop the apps
again. `guide coolify newstarters-talk/production/newstarters-talk` shows the _Coolify ID_:

```bash
app=paste-the-coolify-id-here
in_app() { docker ps -aq --filter "label=com.docker.compose.project=$app" --filter "label=com.docker.compose.service=$1"; }
apps() { for part in api api-realtime api-worker; do in_app $part; done; }
docker stop $(apps)
```

### 5. The databases

In this order, one line at a time. `list` shows what there is, and the time is in each name: look at it **before** you restore. `restore` asks for the administrator's
password, which is in the settings. Details: [postgres-restore.md](postgres-restore.md), [redis-restore.md](redis-restore.md).

```bash
docker exec -it $(in_app postgres-backup) backup list --from s3
docker exec -it $(in_app postgres-backup) backup restore latest --from s3 --confirm peyam   # asks for POSTGRES_PASSWORD
docker exec -it $(in_app redis-store-backup) backup list --from s3
docker exec -it $(in_app redis-store-backup) backup restore latest --from s3 --confirm redis-store   # asks for MEMORY_ADMIN_PASSWORD
```

Each one ends with `restore finished`. `password authentication failed` or `is the password right?`: nothing was changed, try again. Does it say `restore refused`, because there is a newer backup by hand? Then write the name of the one you want instead of `latest`, such as `manual/…`
([DEP-BAK-10](../guide/rules/backups/index.md)).

Jobs that were waiting at the time of the backup run again now. Is that bad here, because emails would go out twice? Then leave the store empty
([DATA-MEM-07](../guide/choices/database/in-memory/index.md)).

### 6. The uploaded files

This can take long. The apps can already start while it runs: missing files then come one after the other.

```bash
docker exec -it $(in_app files-backup) backup list --from s3
docker exec -it $(in_app files-backup) backup restore latest --from s3 --confirm files
```

The recordings of the customers come back with them ([who can read them](../../infra/README.md#who-can-read-recordings)): don't open one to check. Take a
file of your own.

### 7. The apps

```bash
guide coolify redeploy newstarters-talk/production/newstarters-talk
```

People who were deleted after the backup are back ([SEC-PII-05g](../guide/rules/security/personal-data.md)), and **no list of them is left**: it was in the database that is
lost. An operator deletes each one by hand, because somebody asked for it. So look for these requests where they arrive, such as your emails, from the day of
the backup on, and delete these people again:

```bash
docker exec -it $(in_app api) node dist/scripts/delete-account.js paste-the-id-here
```

Did you take an older backup than the newest one, as after a break-in? Then the newest one knows more of them. Restore it first, save its list as in step 3 of
[postgres-restore.md](postgres-restore.md#mitigation), restore the one that you want, and delete the people on the list.

### 8. Check, before anybody comes

```bash
guide coolify newstarters-talk/production/newstarters-talk
```

It says `running, healthy`. That takes up to ten minutes: ClamAV gets its signatures from the internet first. Everything else works before that.

Is the data there? The tables have a size, not all of them 8 kB:

```bash
docker exec -it $(in_app postgres) psql -U postgres -d peyam -c "select schemaname, relname, pg_size_pretty(pg_total_relation_size(relid)) from pg_stat_user_tables order by pg_total_relation_size(relid) desc limit 10"
```

Open an old file in the app, and upload a new photo. Anything else than a photo says that it is being checked until ClamAV is ready, and opens after that.
`healthy` doesn't say whether that works. Then call somebody in another network, once alone and once with
a third person: `healthy` doesn't say either whether the ports of the calls are open.

### 9. DNS, last

Change the address of every host to the new server ([infra/README.md](../../infra/README.md) lists them). It takes as long as
the TTL says, usually a few minutes. The certificate comes by itself, after the first visit.

Then do [step 4 of production-down.md](production-down.md#4-check-that-it-works): open every address, log in, and do one important thing.

### 10. Afterwards

- Tell the clients that it works again.
- Tell them **what is missing**: everything after the last backup.
- **After a break-in**, give the backups a new password today:
  1. In the password manager, keep the old `BACKUP_ENCRYPTION_PASSWORD`, with the name of its folder in the bucket. Without it, the old backups can't be opened any more.
  2. In the settings of production, write a new `BACKUP_ENCRYPTION_PASSWORD` **and** a new folder, such as `BACKUP_S3_PATH=my-backups/newstarters-talk/production-2`. One folder
     can't have files with two passwords. Then start the new version of the settings, as in the step with the apps.
  3. Take a new backup, as below. Restore it once on your computer or on staging. Then delete the old folder, on the website of the bucket's provider: the key of the server
     can't do it for good. Only now is the old password no longer needed.
- Take a new backup, and look tomorrow whether the one of the night came by itself:

  ```bash
  docker exec -it $(in_app postgres-backup) backup --once --to local --to s3
  docker exec -it $(in_app redis-store-backup) backup --once --to local --to s3
  docker exec -it $(in_app files-backup) backup --once --to local --to s3
  ```

- The daily jobs of the server run here too ([deployment](../guide/choices/deployment/index.md)).
- Write down why, within two days ([step 6](production-down.md#6-write-down-why)). Add the time it took to the table at the end of this page.

## When the registry is gone too

The images can be built again from the git tag, because the same code gives the same app. On your computer, with the version that ran:

1. Choose a registry that works now. A free one, such as GitHub's, is enough for today. Write its login into `.env.registry`
   ([registry](../guide/choices/registry/index.md)).
2. Build and push every image:

   ```bash
   git switch --detach v1.4.2
   export IMAGE_TAG=1.4.2
   scripts/build.sh
   scripts/push.sh --skip-latest
   ```

3. On the server, set `IMAGE_PREFIX` to the new place. `IMAGE_TAG` stays the same.

## Practise it

Once before going live, on a small temporary server, and then once a year. Follow the steps word for word, and correct this page where it was wrong. It is a
practice, so some settings must be different, or real clients would notice:

| Setting                                            | In a practice                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------- |
| The hosts, such as `API_HOST`                      | A test address, such as `practice.example.com`                        |
| `ENVIRONMENT`                                      | `practice`, so that nobody gets an alert                              |
| `SERVER_PUBLIC_IP`                                 | The address of the temporary server                                   |
| The key of the backups                             | One that can **only read**, so that the real backups can't be touched |
| Keys for emails, notifications and other companies | The ones of staging, so that nothing is really sent                   |

Leave out _The old server is off_, and give only the test address to the new server: the real one keeps running.
Leave out the new backup under _Afterwards_ too: the key that can only read refuses it.
At the end, delete the temporary server **and its disk**, because real data is
on it. The time from the first step to the first login is what you can promise your clients. It is the RTO in
[infra/README.md](../../infra/README.md).

| Date       | Time it took                    | What went wrong                                                                                                                                                                                                                                                                                |
| ---------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2027-01-01 | 85 seconds for the steps 4 to 7 | Not a real server: a stack on a computer, with the images there already, a second storage as the bucket, and hardly any data. It doesn't count as the time that you can promise. After a wrong password, the restore of Redis failed for good (repaired), and step 7 named a list that is lost |
