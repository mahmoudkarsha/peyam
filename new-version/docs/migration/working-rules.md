# Rules for everybody who moves a part

1. Read `project.yml`, [plan.md](plan.md), the ADRs, the page of your app and the pages in `docs/guide/` that belong to your part. **The guide decides how the code looks; the old code decides what it does**, except where the plan or an ADR says something new.
2. Hevkar (`D:/work-projects/personal/newstarters/hevkar`) is built with the same choices, and Armanc (`D:/work-projects/personal/newstarters/armanc`) too. Look there first, and take over what fits, without its name and its business. Copying a file and adapting it is right; leaving something of the other product in it isn't. For the look, the example is Hevseng (`D:/work-projects/personal/newstarters/hevseng`, `packages/ui` and `apps/operations-console`). All three, and the guide, are **read only**.
3. The old version (the root of this repo, outside `new-version/`) is **read only**.
4. Write only in the folders that your task names. Never commit, push, stash, reset or switch a branch: the lead does that.
5. Never open or print `.env` files, neither here nor in the other projects. Make test settings from `.env.example`. No real mail server, push service or other server is ever called: tests use stand-ins.
6. The computer is shared with another job. Every heavy command (install, build, type check, linter of an app, tests, everything with Docker) goes through the queue: `bash C:/Users/mahmo/AppData/Local/Temp/claude/s/449333898564/scratchpad/heavy.sh <seconds> <command…>`. Exit 75 means that nothing ran: try again. One at a time. Run only the tests of your part.
7. `CI=true pnpm install --ignore-scripts`, never without `--ignore-scripts`: it would write hooks into the repo of the owner.
8. Containers, volumes, images and programs that you didn't start stay as they are, and never `docker prune`. Yours have names that start with `peyam-`, and are gone when you finish. Docker hangs here when a container mounts files of this computer: use images, named volumes and `docker cp`. Always `export MSYS_NO_PATHCONV=1`. Playwright always with `PLAYWRIGHT_SKIP_BROWSER_GC=1`.
9. Never weaken a check, a limit or a test so that it passes. Never `--no-verify`. If something that protects the computer blocks a command, don't work around it: report it.
10. The disk is small. Delete what you built and no longer need, only your own. Files of your own go into a folder with the name of your part in the scratchpad.
11. Every text that people see is in four languages: `ku` (Kurmanji in Latin letters, informal), `ar`, `tr` and `en`. Take over old texts where they still fit. New ones in ku, tr and ar are collected in [new-texts.md](new-texts.md) for a native reader.
12. The name of the platform is a setting, `PLATFORM_NAME`. "Peyam" stands in no text, email or title.
13. Recordings: [ADR 0006](../adr/0006-recordings-belong-to-the-organization.md) is the strictest rule of this project. Nothing of the platform's side shows, names, counts one by one, or logs a recording.
14. Say what you tested and what you didn't. A guess is called a guess.
