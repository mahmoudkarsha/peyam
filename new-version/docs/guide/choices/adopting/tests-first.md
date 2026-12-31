# Tests first

Part of [Adopting the guide](index.md).

## How it works

The old tests rarely help. Most of them call functions and classes, and these won't exist any more. What stays the same is what a client sees. So the tests for a migration stand **outside**: they know an address,
and nothing about the code behind it.

```mermaid
flowchart LR
  tests["e2e/same-as-before/<br/>the same tests"] -->|"E2E_BASE_URL=old"| old["Old version"]
  tests -->|"E2E_BASE_URL=new"| new["New version"]
  old --> olddb[("Database")]
  new --> newdb[("The same data")]
```

They describe what the old version **does**, not what it should do. When it rounds a price the wrong way, the test expects the wrong price. That feels strange, but otherwise nobody can tell a mistake of the
migration from an old one.

## ADOPT-TEST-01 First green on the old version

- **ADOPT-TEST-01a** The tests of a module MUST pass on the old version before anybody writes its new code. The first box on the app's page says so.
- **ADOPT-TEST-01b** Then the same files, unchanged, MUST pass on the new version. That is the second box.
- **ADOPT-TEST-01c** Whoever moves a module MUST NOT change its tests. Is a test wrong? Then it is corrected on its own, and has to pass on the old version again.
- **ADOPT-TEST-01d** Try once whether a test can fail: change the expected value, and see it turn red.

## ADOPT-TEST-02 What they cover

A percentage says nothing here, because it counts lines and not what people do. The list of modules is the measure:

| What | At least |
|---|---|
| Every endpoint that is moved | One request that works, and one that is refused |
| Every page | It opens, and its main action works |
| Money, permissions, deleting | Every rule, with the values at the edge: zero, the last one, exactly the limit |
| Lists | Order, paging, filters, an empty list |
| Jobs and incoming webhooks | What is different afterwards |
| What was a bug before | One test for each that the history or the issues mention |

- **ADOPT-TEST-02a** Areas that had no tests get them now, on the old version. That is the largest part of the work, and the reason why the result can be trusted.
- **ADOPT-TEST-02b** An app on a phone that will be written again can't run the same tests. Its API has them. For its screens there is a list to go through by hand, with a picture of every old screen.

## ADOPT-TEST-03 How they are written

They are in `e2e/same-as-before/<module>.test.ts`, with Playwright, because it can call an API and click through pages ([tools](../../rules/testing/tools.md)). It doesn't matter which language the apps have. `E2E_BASE_URL` says which version they ask, as for all E2E tests (TEST-TOOL-07).

```ts
import { expect, test } from "@playwright/test";

test("an order can't be cancelled after it was sent", async ({ request }) => {
  const order = await sentOrder(request);
  const answer = await request.post(`/orders/${order.id}/cancel`);
  expect(answer.status()).toBe(409);
  expect(await answer.json()).toEqual({ error: "ORDER_ALREADY_SENT" }); // the old format stays (ADR 0001)
});
```

- **ADOPT-TEST-03a** Only variables differ between the two versions: `E2E_BASE_URL`, and the command that starts a job, such as `RUN_EXPIRE_ORDERS`. A test with `if (old)` in it proves nothing.
- **ADOPT-TEST-03b** A test looks only at what a client can see: the answer, the page, and what another request shows afterwards. Never into the database.
- **ADOPT-TEST-03c** It compares **whole** answers with `toEqual`, so that a missing or an additional field shows. What differs each time, such as an ID or a time, is checked for its form.
- **ADOPT-TEST-03d** Each test makes the data it needs through the API, never from real data (DATA-SEED-05). What the API can't make is in `same-as-before/seed.sql`: the first user, an order from last month. The schema is
  the same, so one file fits both databases. Load it into a new database before each run: a job that finds nothing to do any more passes its test without proving anything.
- **ADOPT-TEST-03e** Payments, emails and others outside are a fake server that both versions call. The tests also look at what arrived there.
- **ADOPT-TEST-03f** A file tests only its own module. A test that asks for customers **and** orders stays red until the last of them is moved.
- **ADOPT-TEST-03g** One test for each kind of time compares a new one with the clock: `createdAt` is less than a minute ago. Checking only its form doesn't notice when it is an hour off.

## ADOPT-TEST-04 Reading can be compared directly

For everything that only reads, there is a cheaper way: ask both versions, on a copy of the same data, and compare.

```ts
const { OLD_URL = "", NEW_URL = "" } = process.env;
test.skip(!OLD_URL || !NEW_URL, "needs both versions, on copies of the same data");

test("both versions answer the same", async ({ request }) => {
  const versions = [
    { url: OLD_URL, headers: await login(request, OLD_URL) }, // { authorization: "Bearer …" }: each version has its own sessions
    { url: NEW_URL, headers: await login(request, NEW_URL) },
  ];
  for (const path of ["/orders?page=2", "/orders?status=sent&sort=-date", "/customers/7", "/customers/0"]) {
    const [before, after] = await Promise.all(
      versions.map(async ({ url, headers }) => {
        const answer = await request.get(url + path, { headers });
        return { status: answer.status(), body: await answer.json() };
      }),
    );
    expect.soft(after, path).toEqual(before); // soft: one run shows every difference
  }
});
```

It finds what nobody thinks of: `null` or a missing field, `10` or `"10.00"`, a time with or without a zone, another order when two rows are equal. In our trial, 25 tests were green on both versions, and this one still found that
the list of orders gave its times in another form. The paths come from the log of the old version, without personal data. Add the strange ones: page 0, a search for `%`, an ID that doesn't exist.

- **ADOPT-TEST-04a** Nobody writes into the two copies between the restore and the comparison. One new order is enough for a difference on every page.
- **ADOPT-TEST-04b** An answer that isn't JSON, such as the HTML of an unknown address, needs `text()` instead.

## ADOPT-TEST-05 Afterwards

These tests are slow, and there are many. After the replacement, a few important journeys stay in `e2e/` ([TEST-LVL-01](../../rules/testing/test-levels.md)). The others go, **when** the new code has its own unit and
integration tests for the same rules. It has to, because `guide check` asks for the usual [coverage](../../rules/testing/coverage.md).

*Checked (2026-12-25), on a made-up shop with three modules, a login and a job: 25 tests with Playwright 1.66 on the old version (Express) and then on the new one (NestJS), and the comparison on 22 addresses. **Not tried**: pages in a browser, a
fake server for payments and emails, incoming webhooks, and apps on phones.*
