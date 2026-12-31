# The replacement

Part of [Adopting the guide](index.md).

## How it works

Everything is moved, and all tests pass on both versions. Now the new version takes the place of the old one, twice: in the **repo**, where its folder becomes the root, and on the **server**, where people use it. Nobody can prove
that a program is 100% right. So there is a checklist, a rehearsal with real data, and a way back that was tried.

```mermaid
flowchart LR
  list["Checklist"] --> trial["Rehearsal<br/>on a temporary server,<br/>with a copy of the real data"]
  trial --> yes{"The developer<br/>says yes"}
  yes --> repo["Repo:<br/>one commit"] --> server["Server:<br/>old off, data over, new on"]
  server --> watch["Watch for two weeks"] --> tidy["Tidy up"]
  server -.->|"it doesn't work"| back["Back to the old version"]
```

## ADOPT-REPLACE-01 The checklist

It is at the end of the plan, and every line is ticked by whoever did it:

- Every module on every app's page has both boxes ticked. So does every fix in the old version.
- All tests in `same-as-before/` pass on both versions, on the same day.
- `guide check` finds nothing, except the open lines of `docs/go-live.md`. The replacement is a [going live](../../rules/production/going-live.md): its list counts here too.
- The rehearsal went well (ADOPT-REPLACE-02), and so did the way back (ADOPT-REPLACE-05).
- The developer has used the new version, and said yes in their own words. **An agent never decides that.**

## ADOPT-REPLACE-02 A rehearsal with real data

Test data is tidy. Real data has ten years of surprises: a customer without a name, a date in the year 0201, two accounts with the same address.

- **ADOPT-REPLACE-02a** It takes place on a temporary server and never on somebody's computer (DATA-SEED-05). The steps are those of a lost server: `docs/runbooks/server-lost.md`. So the project has practised that as well.
  Only the restore is another one, because the backup comes from the old version ([ADOPT-REPLACE-04](#adopt-replace-04-the-server-one-evening)).
- **ADOPT-REPLACE-02b** **Before the app starts, everything that reaches people is off**: emails, payments, messages, webhooks. Otherwise real customers get a second reminder.
- **ADOPT-REPLACE-02c** The migrations run on the copy, and the time is measured. That is how long the project will stand still.
- **ADOPT-REPLACE-02d** Compare the reading requests of both versions on this data ([ADOPT-TEST-04](tests-first.md)), and count: customers, orders, the sum of all invoices.
- **ADOPT-REPLACE-02e** Afterwards the server is deleted with its disk.

## ADOPT-REPLACE-03 The repo: one commit

On a branch, with nothing uncommitted, and with both versions stopped: Windows doesn't delete a folder in which a program runs.

**First look for files in the way.** The new files move up over what is there. An untracked file stops the command, and nothing changes. A file that git **ignores** is overwritten without a word. This lists them, and nothing
may come out:

```bash
git ls-files --others --ignored --exclude-standard | grep -v '^new-version/' | grep -Fxf <(git ls-tree -r --name-only HEAD:new-version)
```

Then the first command remembers the old version, and the second one makes the root exactly what `new-version/` was:

```bash
git tag before-the-guide
git read-tree -u -m HEAD HEAD:new-version
```

The old files go, the new ones move up, and everything else that git ignores stays where it was: `.env`, uploaded files, `node_modules`, in the root and in `new-version/`.

Now prove that the root is what was tested. Both lines must be the same:

```bash
git write-tree
git rev-parse HEAD:new-version
```

```bash
git commit -m "refactor: replace the old version with the migrated one (#40)"
git status --short --ignored      # what is left over
```

- **ADOPT-REPLACE-03a** The left-overs are looked at **one by one**, and never deleted all at once. An old `.env` or a folder with uploads may be the only copy: ask. First the old `.env` moves to a place outside the repo, then
  `new-version/.env` to the root: the other way round, the old one is gone. A folder with `??` in front was hidden by the old `.gitignore` only. Add it to the new one **before** any `git add` (ADOPT-PLAN-02f).
- **ADOPT-REPLACE-03b** Delete the old `node_modules` before installing: pnpm keeps the old packages in it, and one that is missing in the new `package.json` would work on this computer only. Then `lefthook install`, and run
  `bash scripts/verify.sh` and the tests in the root. When the old version used Husky, lefthook refuses until `git config --unset-all --local core.hooksPath`. Paths can hide in the CI: its job now reads the `Jenkinsfile` or workflow in the root.
- **ADOPT-REPLACE-03c** `git log --follow <file>` still finds the history of files that moved. The rest is at the tag: `git show before-the-guide:src/orders.js`.

## ADOPT-REPLACE-04 The server: one evening

Choose a time when few people work, and tell them before.

1. Take a backup of the old version, and check that it is on the other server too.
2. **Stop the old version**, with its cron jobs. From now on, nothing writes.
3. Take the last backup. Restore it into the new database, which is empty, and copy the uploaded files (ADOPT-REPLACE-04c).
4. Start the new version. `migrate` runs first.
5. Compare the numbers of the rehearsal: customers, orders, the sum of all invoices.
6. Log in, do the most important thing from the beginning to the end, and run the tests that only read.
7. Move the address to the new version. Watch the log for an hour.

- **ADOPT-REPLACE-04a** The two versions MUST NOT run on real data at the same time. Both would send the emails and run the jobs.
- **ADOPT-REPLACE-04b** The old version keeps its database, its files and its containers, stopped. They are the way back.
- **ADOPT-REPLACE-04c** The tables must belong to the new owner, or the app may not read them. `dc` is the short command of `docs/runbooks/server-lost.md`, and `old.dump` comes from `pg_dump --format=custom`:

  ```bash
  dc exec -T postgres pg_restore -U postgres -d shop --no-owner --no-privileges --role=shop_owner --exit-on-error < old.dump
  dc exec postgres psql -U postgres -d shop -c "ALTER DATABASE shop SET timezone TO 'Europe/Berlin'"
  ```

  The second line only when times have no zone ([why](expected-problems.md#what-else-goes-wrong-with-data)).

## ADOPT-REPLACE-05 The way back

- **ADOPT-REPLACE-05a** Before the evening, decide what is bad enough to go back, and until when. For example: nobody can log in, or a sum is wrong, and it isn't solved within an hour.
- **ADOPT-REPLACE-05b** Going back means: stop the new version, start the old one, move the address back. It takes minutes, because nothing of it was deleted.
- **ADOPT-REPLACE-05c** What people entered into the new version since then is **not** in the old database. After an hour that is little, and can be entered again. After a day it isn't. From then on, mistakes are repaired in the new
  version ([the runbook](../../rules/production/production-down.md)).
- **ADOPT-REPLACE-05d** In the repo, on a branch, the same trick as before: `git read-tree -u -m HEAD before-the-guide`, and a commit. It gives exactly the old version, also when there are commits after the replacement. `git revert` works only
  as long as none of them touched the same files. Then the old `.env` comes back, and the old packages are installed again.

## ADOPT-REPLACE-06 Tidying up

After two quiet weeks:

1. Make an issue of every line in *Bugs for later*, and of what the ADR postponed (ADOPT-PLAN-06). The next step deletes the list.
   Then set `adopting: no`, delete `docs/migration/`, and run `guide update`. That removes these pages from the project.
2. Take the last backup of the old database, and keep it as long as the law or the client wants. Then delete the old containers, with their data, **after the developer's yes**.
3. Change every secret that both versions used. The old ones are on more computers than anybody remembers.
4. Do the issues of step 1, one at a time. Now they are normal work.
5. The tag `before-the-guide` stays.

- **ADOPT-REPLACE-06a** The project goes on with its **own** version numbers. An old project at `1.4.2` becomes `1.5.0` with the replacement, because its users see the same as before, or `2.0.0` when one of its clients has to change
  something (REL-VER-01). It doesn't start again at `0.1.0`. Where the go-live list says that `1.0.0` waits (PROD-LIVE-02a), here it is this version that waits.

*Checked (2026-12-25), on a made-up shop. The repo, with Git 2.56 on Windows: `read-tree` changed about 300 files in less than a second, both hashes were the same, and `.env`, `uploads/` and `node_modules` were unchanged in both places. The new version passed its tests
from the root. Both ways back gave exactly the old files, and the old version ran again. The evening, with two Postgres containers (16 and 17) and a very small database: stop, backup, restore, `migrate`, start and compare took 7 seconds, and going back half a second. **Not
tried**: a real server, a large database, the CI, moving an address, `lefthook install` in this repo (only its refusal, in another one).*
