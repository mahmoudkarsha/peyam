# The text for a subagent

The lead agent fills in what is in `<…>`, and sends the part below the line (ADOPT-MOVE-03).

---

Move the module `<orders>` of `<apps/api>` to the new version of this project.

**Work only in** `<path of your worktree>`, on the branch `<refactor/12-move-orders>`. Other agents work on other modules at the same time.

**Read first:**

1. `new-version/docs/guide/choices/adopting/modules.md`: how a module is moved.
2. `new-version/docs/migration/<api>.md`: the line of your module, and what is written about it under *Good to know*.
3. `new-version/docs/guide/README.md`: the rules for `<apps/api>`. Follow its links for your stack and architecture.
4. The old code: `<src/orders/>`. The finished module `<customers>` is an example of the result.

**It is done when** the tests in `new-version/e2e/same-as-before/<orders>.test.ts` pass on the new version, unchanged, `bash scripts/verify.sh` passes in `new-version/`, and the work is committed on your branch.

**You may change** only `<new-version/apps/api/src/features/orders/>` and the tests of this module, `<new-version/apps/api/test/integration/orders/>`. You may also add the line that switches the module on in `<new-version/apps/api/src/app.module.ts>`.

**You must not:**

- change the tests in `same-as-before/`, or anything of the old version;
- change the contract, the database schema, shared code, packages or the plan. If you need something there, stop and say what;
- improve anything that people can see. Is it a bug? Do the same, and tell me;
- show or copy a secret, contact a real server, use `--no-verify`, or push.

**Start the old version:** `<command, address>`. **Start the new one:** `<command, address>`. Both have their `.env` and a database of their own, `<shop_orders_old, shop_orders_new>`.
**Fill a database again** before each run of the tests: `<command>`. Use the ports `<4100 to 4109>`, and stop only what you started.

**At the end, tell me:** what you ran and its result, every difference and every bug you found, and what you didn't try.
