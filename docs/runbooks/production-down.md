---
last-reviewed: 2027-01-01
---

# Production is down

Something is wrong with Talk in production. Do these six steps, in this order. First make it work again. Ask why later.

| How bad? | What it means                                | When                     |
| -------- | -------------------------------------------- | ------------------------ |
| **SEV1** | Nobody can work, or data is lost or leaked   | Now, also at night       |
| **SEV2** | An important part doesn't work               | The same day             |
| **SEV3** | Something small, or there is a way around it | Planned, like other work |

**Are you an AI agent?** Look at everything, and say what you would do. Ask before a restart, and before going back a version. Never restore and never
delete anything yourself ([PROD-DOWN-04](../guide/rules/production/production-down.md)).

**Did somebody break in?** Change nothing here, and go to [server-lost.md](server-lost.md#somebody-broke-in).

**The commands** below that start with `guide` run on your computer, in the project's folder. `newstarters-talk/production/newstarters-talk` is the place in
Coolify: project, environment, app. `guide coolify` alone shows all of them, if yours has another name.

For the ones that start with `docker`, log in to the server. Paste this first, with the _Coolify ID_ that
`guide coolify newstarters-talk/production/newstarters-talk` shows:

```bash
app=paste-the-coolify-id-here
in_app() { docker ps -aq --filter "label=com.docker.compose.project=$app" --filter "label=com.docker.compose.service=$1"; }
apps() { for part in api api-realtime api-worker; do in_app $part; done; }
```

## 1. Look

1. Open the app on your phone, without Wi-Fi. **It works?** Then it is probably one person or one network. Ask for the time, the page and a picture of
   the screen. Go on only when others have it too.
2. See which part is broken. Open each address ([infra/README.md](../../infra/README.md) has the real ones):

   | App                  | Open                                 | When it is well   |
   | -------------------- | ------------------------------------ | ----------------- |
   | `api`                | its address and then `/health/ready` | `{"status":"UP"}` |
   | `web`                | its address                          | You see the page  |
   | `operations-console` | its address                          | You see the page  |

3. See what runs:

   ```bash
   guide coolify newstarters-talk/production
   ```

4. Open Grafana, dashboard _Services_. It shows since when, and which app.
5. You can't even log in to the server? Look at the status page of its provider, then go to [the server is gone](#the-server-is-gone).
6. Decide how bad it is, with the table at the top. **SEV1 or SEV2: [tell the clients](#5-tell-the-clients) now**, in one minute, and then go on.

## 2. What changed last

Most trouble comes from the last change. Look at these, and compare them with the time it began:

- **A deploy?** This shows the version that runs, and whether it was started again since the last change:

  ```bash
  guide deployments newstarters-talk/production
  ```

- **What was in it?** [CHANGELOG.md](../../CHANGELOG.md): the newest version is at the top, and the one below it is the way back.
- **A setting, a password or DNS?** Who changed something today, and where?
- **Something outside?** The provider of the server, the DNS, the emails, the notifications (Firebase): look at their status pages.

## 3. Make it work again

Take the first line that fits:

| What you see                                                                  | Do this                                                                                                                       |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| It began right after a deploy or a changed setting                            | [Go back to the version before](#it-began-after-a-deploy)                                                                     |
| You can't log in to the server, and its provider can't start it               | [The server is gone](#the-server-is-gone)                                                                                     |
| `No space left on device` in a log, or nothing can be saved                   | [The disk is full](#the-disk-is-full)                                                                                         |
| A database is stopped or `unhealthy`, or data is wrong or missing             | [The database is broken](#the-database-is-broken)                                                                             |
| An app is stopped or `unhealthy`, starts again and again, or doesn't answer   | [An app is down](#an-app-is-down)                                                                                             |
| All apps run, but everything is slow, or people get "We are very busy"        | [Too much load](#too-much-load)                                                                                               |
| The app is there, but many things end in an error                             | [Requests fail](#requests-fail)                                                                                               |
| Strange requests, very many failed logins, or somebody sees what isn't theirs | [Somebody attacks](#somebody-attacks)                                                                                         |
| Everything works except calls, or nobody hears anything in them               | [Calls don't work](#calls-dont-work)                                                                                          |
| Messages come only after the page is loaded again                             | [An app is down](#an-app-is-down), with `api-realtime`                                                                        |
| Files stay "being checked"                                                    | [An app is down](#an-app-is-down), with `clamav`. It needs about two minutes, then the files that waited arrive by themselves |
| Only one thing fails: emails, or notifications on the phones                  | [Something outside doesn't answer](#something-outside-doesnt-answer)                                                          |

### It began after a deploy

Go back first, and don't search for the mistake on production. The version to go back to is the second one in
[CHANGELOG.md](../../CHANGELOG.md), here `1.4.2`. Was it only a setting? Put the old value back, and skip step 1.

1. In Coolify, open the app's **Environment Variables**, and set `IMAGE_TAG` to `1.4.2`.
2. Start it. It asks for a yes:

   ```bash
   guide coolify redeploy newstarters-talk/production/newstarters-talk
   ```

- **The phone app** can't go back. Stop the rollout in the store, then send a repaired version with a higher number
  ([DEP-STORE-06](../guide/choices/distribution/store.md)).

Only the apps go back. The database stays as it is, and the old version works with it
([DEP-ROLL-02](../guide/rules/releases/rollback.md)).

### An app is down

Alerts: `ServiceDown`, `NotReady`

These commands are for `api`. Write the name of the app that is down instead.
A second container of the same image, such as a `worker`, has a name and logs of its own: the errors of its jobs are only there.

1. **Save its logs first.** They are gone as soon as the container is replaced:

   ```bash
   guide coolify logs newstarters-talk/production/newstarters-talk --part api --lines 5000 > api.log
   ```

2. **Start it again:**

   ```bash
   docker restart $(in_app api)
   ```

   Can't you log in to the server? This starts everything again, not only this app:
   `guide coolify redeploy newstarters-talk/production/newstarters-talk`

3. Wait a minute, and look whether it is healthy (step 1). **It works?** Go to [step 4](#4-check-that-it-works).
4. **It stops again?** Read the last lines of the saved log:

   | The log says                           | Then                                                      |
   | -------------------------------------- | --------------------------------------------------------- |
   | `readiness check failed`               | It can't reach [its database](#the-database-is-broken)    |
   | A variable is missing or wrong         | Put the setting right, and start it again                 |
   | Nothing, it just ends (`Exited (137)`) | Its memory was full: [too much load](#too-much-load)      |
   | Something you don't know               | [Go back to the version before](#it-began-after-a-deploy) |

### Requests fail

Alert: `HighErrorRate`

1. Did it begin after a deploy? [Go back to the version before](#it-began-after-a-deploy).
2. Find the error that comes most often:

   ```bash
   for part in api api-realtime api-worker; do
     echo "== $part"
     guide coolify logs newstarters-talk/production/newstarters-talk --part $part --lines 2000 | grep '"level":"ERROR"' | tail -n 20
   done
   ```

3. Is it about the database? Look whether [it runs](#the-database-is-broken).
4. `No space left on device`? [The disk is full](#the-disk-is-full).
5. Is it about another company? [Something outside doesn't answer](#something-outside-doesnt-answer).
6. None of these? [Start the app again](#an-app-is-down) once. If that doesn't help, go back to the version before.

### Too much load

Alerts: `HighLatency`, `AppOverloaded`, `AppOverloadedOften`, `MemoryLeak`, `JobTooSlow`

The app protects itself: it refuses some requests, and accepts all of them again when it can ([PROD-LOAD](../guide/rules/production/overload.md)). So first find out what is so
heavy. "We are very busy" also comes when an app doesn't run at all. Then go to [an app is down](#an-app-is-down).

1. See what was running when it began. The line `app.overloaded` lists it under `runningTasks`, the oldest first:

   ```bash
   for part in api api-realtime api-worker; do
     echo "== $part"
     guide coolify logs newstarters-talk/production/newstarters-talk --part $part --lines 5000 | grep app.overloaded | tail -n 3
   done
   ```

2. **One heavy task**, such as an export? Ask the person who started it to wait. [Start the app again](#an-app-is-down) to end it.
3. **One person or one organization that sends far too much?** Sign that person out and block them, or suspend the organization, in the operations
   console. Both can be undone there.
4. **The load is gone, but the memory stays full?** That is a mistake in the code. The app starts itself again, and that helps until it is repaired.
5. **Simply many people?** Give the app more memory: `mem_limit` in `infra/coolify/compose.yml`, and deploy. Is the server itself full? Then it needs to
   be a bigger one.

How to find heavy tasks: [PROD-HEAVY](../guide/rules/production/heavy-tasks.md).

### The disk is full

Alerts: `DiskFilling` (80%), `DiskAlmostFull` (90%)

At 80% everything still works: clean up this week. When it is full, everything stops that has to write. Even then nothing is lost yet, so **don't delete
anything in a hurry**. Delete only what belongs to Talk: other projects may be on this server.

1. See how full it is, and what takes the space. Log in to the server:

   ```bash
   df -h /
   docker system df -v
   ```

2. Look which versions of our images are there. The names start with `IMAGE_PREFIX`:

   ```bash
   docker image ls "paste-IMAGE_PREFIX-here*"
   ```

3. Delete the old ones, one by one, by name. **Keep the version that runs and the one before.** They come back from the registry when somebody needs them:

   ```bash
   docker image rm registry.example.com/newstarters-talk/api:1.2.0
   ```

   Docker refuses to delete one that is in use. Never add `--force`.

4. Still above 80%? [PROD-DISK-05](../guide/rules/production/full-disk.md) says what comes next, in which order.
5. Has the database stopped? Start it first ([how](#the-database-is-broken)).
6. Start again what else had stopped ([how](#an-app-is-down)).

**Never** use these:

- `docker volume prune` or `docker system prune --volumes`. Volumes are the data itself.
- `docker image prune --all`. It also deletes images of other projects on this server. Most come back from their registry, but one that is in no registry is lost.

### The database is broken

1. **It doesn't run?** First look whether [the disk is full](#the-disk-is-full). Then save its logs and start it again, like
   [an app that is down](#an-app-is-down). The name to use there: `postgres`, `redis-store`.
2. **Data is wrong or missing?** Stop the apps, so that it doesn't get worse:

   ```bash
   docker stop $(apps)
   ```

3. **The owner decides about a restore**, nobody else. It takes everything back to the time of the backup, and what came after it is lost.
4. Follow the runbook: [postgres-restore.md](postgres-restore.md), [redis-restore.md](redis-restore.md).
   Is the file missing? Then nobody wrote it yet. The commands are in [server-lost.md](server-lost.md#the-steps) too, under _The databases_.
5. Start the apps again, and go to [step 4](#4-check-that-it-works):

   ```bash
   docker start $(apps)
   ```

### Somebody attacks

Alerts: `AttackMayHaveWorked`, `ManyFailedLogins`, `ManyDeniedAccesses`

Every public site is tried out all day long. That alone is no emergency. It is one when an app answered an attack with `5xx`, when one account gets very
many failed logins, or when one user asks for many things that aren't theirs.

1. **Save the logs first**, before a restart or a deploy, because both can delete them. They have personal data, so keep the file where only the team can
   read it:

   ```bash
   for part in caddy api api-realtime api-worker; do
     guide coolify logs newstarters-talk/production/newstarters-talk --part $part --lines 50000
   done > ~/attack-$(date +%F).log
   ```

2. Open the dashboard _Security_ in Grafana. It shows when it began, and what they tried.
3. See the single lines:

   ```bash
   grep -E 'attack\.suspected|"security\.' ~/attack-$(date +%F).log | tail -n 50
   ```

   | `status`                   | What it means                                                                 |
   | -------------------------- | ----------------------------------------------------------------------------- |
   | `400`, `401`, `403`, `404` | The app refused it                                                            |
   | `5xx`, or none at all      | Something got further than it should. Read the app's error of the same minute |
   | `200`                      | A wrong guess, or it worked. Look at what this address does with the input    |

4. See who it was: search for the same `clientAddress`, `userId` or `account` in the other lines. After many failed logins: did one work in the end?
5. **An account was taken over, or is misused?** Block it, and end its sessions. Tell its owner, and set a new password.
6. **Something worked?** Close the hole, or take that part offline until it is closed. Going back a version helps only when the hole is new.
7. Then change every secret that this app can read: passwords, API keys, signing keys ([secret-rotation.md](secret-rotation.md)). If the login's secret is one of them, end all sessions too: a new
   secret alone doesn't.
8. **Data was changed or deleted?** [The database is broken](#the-database-is-broken) says how to go on. Use a backup from before the attack.
9. **Data got out, or nobody can rule it out?** Tell the owner now. The authority must know within 72 hours
   ([SEC-PII-09](../guide/rules/security/personal-data.md)).

**Don't** block one address and think it is over: the next one costs nothing. And never attack back. When the case is closed, delete the saved logs, and
add a test that repeats the attack.

**Did they get into the server itself?** Then none of this is enough: [server-lost.md](server-lost.md#somebody-broke-in).

### Calls don't work

Messages still work, so it is a **SEV2**. First find out which calls: with two people, with more, or only recording?

1. See whether the parts run. What is switched off doesn't appear ([the switches](../../infra/README.md#switches)):

   ```bash
   docker ps -a --filter "label=com.docker.compose.project=$app" --format '{{.Label "com.docker.compose.service"}} {{.Status}}' | grep -E 'livekit|coturn|egress'
   ```

2. Then take the line that fits:

   | What people say                                                | Then                                                                                                                                                              |
   | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Calls with two people never connect, but only in some networks | The relay. `docker logs --tail 50 $(in_app coturn)`. Is port 3478 open, for UDP too?                                                                              |
   | A call with more people can't be joined at all                 | The media server or its address. `https://<the calls' address>/rtc/validate` answers `401` when the way to it works, and `502` when it is down                    |
   | They join, but nobody hears or sees anybody                    | The ports of the media. 7882 (UDP) and 7881 (TCP) must be open in the firewall of the provider too, and `SERVER_PUBLIC_IP` must be the address of **this** server |
   | Only recording doesn't start                                   | `egress`. It does one at a time and refuses a second one. It isn't there on a server with fewer than four processors                                              |

3. Start the one that is broken again: `docker restart $(in_app livekit)`. **That ends every call that goes through it.** A restart of `egress` ends the
   recording that runs.
4. The whole server is slow while a call is recorded? Then recording takes the processors. Take `recording` out of `COMPOSE_PROFILES`, set
   `RECORDING_ENABLED` to `false`, and redeploy. Calls go on without recording. Afterwards, `egress` gets a server of its own
   ([ADR 0005](../adr/0005-calls-with-livekit-and-coturn.md)).

**Don't** open a recording of a customer to see whether it works. Nobody of the platform does that ([ADR 0006](../adr/0006-recordings-belong-to-the-organization.md)): record a call of
your own.

### Something outside doesn't answer

1. Look at the status page of that company. Are they down? Then a restart here doesn't help.
2. Is it only here? A key may have expired, or a bill may be open. Log in there and look.
3. Tell the clients what works and what doesn't.
4. Is it better to close a part for now? The [switches](../guide/choices/operations-console/switches.md) of the operations console do it without a release.

### The server is gone

1. Look at the status page of the provider, and at its page for this server. Is it off? Start it there. Wait 10 minutes.
2. It doesn't come back, or its disk is lost: open [server-lost.md](server-lost.md).

### The backup is too old

Alert: `BackupTooOld`

Everything works, but the last good backup is more than a day old. It is a **SEV2**: repair it today.
The backups are `postgres-backup`, `redis-store-backup`, `files-backup`.

1. Read what it says:

   ```bash
   guide coolify logs newstarters-talk/production/newstarters-talk --part postgres-backup --lines 200 | grep -E 'ERROR|WARN'
   ```

   | The log says                                                  | Then                                                                                                                                                 |
   | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Nothing at all                                                | Take one now, as in the next step. It says at once what is wrong. Does the command fail? Then start the container again                              |
   | `no local copy is written`, or `not enough space on the disk` | [The disk is full](#the-disk-is-full)                                                                                                                |
   | `"step":"store"` with `"destination":"s3"`                    | It can't write into the bucket: a key that expired or was changed, or a full bucket. The line after it often says more                               |
   | `no copy outside this server`                                 | `REMOTE_BACKUP_OFF` is `true`, so there is only the local copy. Was it switched off on purpose? Then silence this alert. Otherwise set it to `false` |
   | `"step":"dump"`                                               | It can't read the source: the database is down, or its password was changed                                                                          |
   | `only … bytes, the last one had …`                            | The data is suddenly much smaller. Is something missing? Look **before** you go on                                                                   |

2. Repair it, and take one now:

   ```bash
   docker exec $(in_app postgres-backup) backup --once --to local --to s3
   ```

3. Look again tomorrow. Only the backup of the night shows that the clock works too.

## 4. Check that it works

1. Open the addresses of step 1 again. All are well.
2. Log in, with a normal account and not as an admin.
3. Do the one thing that your clients do most, from the beginning to the end.
4. The alert is gone in Grafana. That takes about 10 minutes.
5. Look again after 30 minutes. Some trouble comes back slowly.

## 5. Tell the clients

For SEV1 and SEV2. Write early: people forgive a mistake sooner than silence. Promise nothing that you don't know yet.

At once:

> Talk has a problem right now: _you can't log in_. We are working on it. I write again at _10:30_, also if it isn't solved by then.

When it works again:

> Talk works again since _10:20_. The problem was _a mistake in the new version_, and it lasted _40 minutes_. _Nothing was lost_, and you don't have to
> do anything. If you still see something strange, please write to me.

**Did personal data get out?** Then the owner has to act today. In the EU, the authority must know within 72 hours, and often the people themselves too.

## 6. Write down why

Within two days, also when it was short:

```bash
mkdir -p docs/incidents
cp docs/guide/rules/production/templates/incident.md docs/incidents/$(date +%F)-login-down.md
```

It says what happened, why, and what stops it from happening again. It is about the cause, never about whose fault it was
([PROD-DOWN-06](../guide/rules/production/production-down.md)). Was a step of this page wrong or missing? Correct it now, and set the new `last-reviewed` at the top.
