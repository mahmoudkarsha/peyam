# Going live

The checklist of peyam, before real people use it in production ([why, and how it works](guide/rules/production/going-live.md)).

- Tick a line only after you **did** it, not because it should be fine.
- A line that doesn't fit is deleted, and the commit says why.
- Many lines need the real server. So a version below `1.0.0` runs there first, while nobody uses it.
- When every line is ticked, release `1.0.0`. From then on, `guide check` fails while a line is open.

## Nothing important is only on the server

If the server is gone tomorrow, these are what you build a new one from ([PROD-LOST-01](guide/rules/production/lost-server.md)).

- [ ] **The code.** Everything is pushed, with the tag of the release.
- [ ] **The settings and secrets.** All variables of production are in the password manager, also the ones without a secret
      ([DEP-SRV-05](guide/rules/infrastructure/servers.md)).
- [ ] **The backups, and their password.** The backups are at another provider than the server, and `BACKUP_ENCRYPTION_PASSWORD` is in the password
      manager. Without it they can't be opened ([DEP-BAK-02](guide/rules/backups/index.md)).
- [ ] **The images.** The registry is on another server. Or you built them again from the tag once, and it worked: `scripts/build.sh`
      ([server-lost.md](runbooks/server-lost.md#when-the-registry-is-gone-too)).
- [ ] **The keys to everything else.** You get into the server's provider, the DNS and the mailbox without this server and without your usual phone. The
      recovery codes are in the password manager.
- [ ] **The new server was practised.** You followed [server-lost.md](runbooks/server-lost.md#practise-it) on a temporary server. The time it took is
      written there, and in [infra/README.md](../infra/README.md) as the RTO.

## The data can come back

- [ ] **There is a copy outside the server.** `REMOTE_BACKUP_OFF` is `false` in production, and the newest backup is in the bucket. Or it stays `true`:
      write here who decided that, until when, and that everything is gone when the server is ([DEP-BAK-11](guide/rules/backups/index.md)).
- [ ] **A backup was restored.** The newest one from **outside** the server, into an empty place. The app worked with it
      ([DEP-BAK-10](guide/rules/backups/index.md)).
- [ ] **How to restore is written down**, and somebody followed it word for word:
      `docs/runbooks/postgres-restore.md`, `docs/runbooks/redis-restore.md`
      ([DOC-RUN-02](guide/rules/documentation/runbooks.md)).
- [ ] **Nobody can delete the backups from the server.** The bucket keeps deleted files for 30 days, and the key of the server can't change that
      ([DEP-BAK-02d](guide/rules/backups/index.md)).
- [ ] **You know how much can be lost.** [infra/README.md](../infra/README.md) says how many hours of work (RPO), and the
      clients know it too ([DEP-BAK-09](guide/rules/backups/index.md)).

## Somebody hears about trouble

- [ ] **Monitoring is on.** `MONITORING_OFF` is `false` in production. Or it stays `true`: write here who decided that, and until when
      ([OBS-CHOICE-02](guide/choices/observability/index.md)).
- [ ] **The check from outside reached a person.** Stop the app for a few minutes, and wait until your phone gets the message
      ([OBS-UP-03](guide/rules/observability/outside-check.md)).
- [ ] **An alert reached a person.** Production is visible in Grafana, and a test message from there arrived
      ([OBS-ALERT-03](guide/choices/observability/telemetry/alerts.md)).
- [ ] **The runbook was read.** You tried the commands of [production-down.md](runbooks/production-down.md) on staging, corrected what was wrong in it, and
      set `last-reviewed` at its top.

## Calls work

Leave out what this server has switched off ([infra/README.md](../infra/README.md#switches)), and write here that it is off.

- [ ] **Only the right ports are open.** From outside, `nmap` or a page that checks ports finds 80, 443, 7881, 3478 and nothing else. Not 7880, 3000, 5432, 6379,
      8333 ([the list](../infra/README.md#ports-that-are-open-to-the-internet)).
- [ ] **Two people hear and see each other**, each on a phone without Wi-Fi and with another provider. Then the relay is used, and `docker stats` shows traffic
      at `coturn`.
- [ ] **Three people hear and see each other**, in three networks. One of them is in an office with a strict network.
- [ ] **A recording can be played** by the owner of the organization, and the whole server stayed quick while it was recorded.
- [ ] **No trace of a recording on our side.** After that recording, nothing in the operations console, in Grafana and in the logs of `caddy`, `api`, `livekit`
      and `egress` names the call or the file ([ADR 0006](adr/0006-recordings-belong-to-the-organization.md)).
- [ ] **The media server has no known faults.** Five faults in LiveKit's image are let through until 2027-01-31 (`.trivyignore.yaml`), because its newest
      version has them too. With two of them, a stranger could overload it and end the calls that are running. Look for a newer LiveKit, take it, and
      delete the five entries. If there is none, decide here whether calls go live with them.
- [ ] **A redeploy was tried during a call**, so that you know what people notice, and when you do it from now on.

## The addresses work

- [ ] **Every address opens** on a phone without Wi-Fi. `http://` leads to `https://`, and the browser shows no warning
      ([SEC-HTTP-01](guide/rules/security/http.md)).
- [ ] **The certificate renews by itself.** You know who does it, and the check from outside warns 14 days before it ends
      ([OBS-UP-02b](guide/rules/observability/outside-check.md)).
- [ ] **DNS can change quickly.** The TTL of each address is 300 seconds. With a day, a new server stays invisible for a day.
- [ ] **Staging and production share nothing**, not even a password ([DEP-SRV-01](guide/rules/infrastructure/servers.md)).

## Only the right people get in

- [ ] **No example passwords.** No variable of production still has its value from `.env.example`
      ([DEP-SRV-05](guide/rules/infrastructure/servers.md)).
- [ ] **Every secret can be changed.** [secret-rotation.md](runbooks/secret-rotation.md) is written: each secret, where it is set, and how to change it
      ([SEC-SECRET-07](guide/rules/security/secrets.md)).
- [ ] **The first admin exists.** You made it with `create-super-admin`, and logged in to the operations console with two-factor
      ([OPS-SETUP-01](guide/choices/operations-console/setup.md)).
- [ ] **The platform is set up.** A super admin stored the mail server in the operations console and looked at the limits ([ADR 0008](adr/0008-the-mail-server-is-set-in-the-console.md)).
      Without a mail server nobody gets an email.
- [ ] **Every super admin has a second factor.** Without one, who has the password can switch it on, and then change the mail server.
- [ ] **The owners of your customers know about the second step.** You told each one to switch it on: it protects their chats and recordings also when
      somebody reads their emails ([ADR 0008](adr/0008-the-mail-server-is-set-in-the-console.md#consequences)).
- [ ] **Emails arrive.** You signed up with an address at a big provider, and the email was in the inbox, not in spam. SPF, DKIM and DMARC are set
      ([DES-MAIL-07](guide/rules/design/email.md)).
- [ ] **Guessing passwords is stopped.** Enter a wrong one 20 times in a row: at some point the answer is `429`
      ([SEC-HTTP-07](guide/rules/security/http.md)).
- [ ] **Customers don't see each other.** With two test customers in production, one opens a link of the other and gets "not found"
      ([TENANT-06](guide/choices/multitenancy/index.md)).

## Money

- [ ] **A plan set by hand works.** You gave a test customer a plan in the operations console, and got the reminder before it ends
      ([PAY-HAND-02](guide/choices/payments/by-hand.md)).

## The phone app

- [ ] **The signing key has a backup.** The keystore **and** `key.properties` are in the password manager. Without them, no client can ever update
      the app ([DEP-SIGN-03](guide/choices/distribution/android-signing.md)).
- [ ] **The finished file works.** You installed the release version, not the debug one, on a real phone, and it talks to production.
- [ ] **The stores have what they ask for**: the privacy policy, what data the app collects, and a login for the reviewer
      ([DEP-STORE-02](guide/choices/distribution/store.md)).

## A bad day was tried

- [ ] **Going back works.** You put the version before into production, and then the newest one again
      ([DEP-ROLL-01](guide/rules/releases/rollback.md)).
- [ ] **The memory limits fit.** You looked at each app while many requests came in. Its limit is about twice what it took
      ([PROD-LOAD-01](guide/rules/production/overload.md)).

## People

- [ ] **The privacy page is there**, and everybody can open it without a login. It names the same data and companies as `docs/personal-data.md`,
      says who can reach a recording, and says that a notification on a phone goes through Google or Apple, who could read who wrote and the text
      ([SEC-PII-01](guide/rules/security/personal-data.md)).
- [ ] **Old data is deleted by itself.** The daily job runs in production, and its log line says how much it deleted
      ([SEC-PII-04](guide/rules/security/personal-data.md)).
- [ ] **The test data is gone**: test users, test customers, test orders. This is the last line, because the others need them.
