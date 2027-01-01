# E2E Tests

Part of [Testing](index.md).

## How it works

An E2E test is a user in a real browser: it opens the web app, clicks, and looks at what appears. Nothing is replaced, not even the database or the emails. So it finds what no other test can:
a wrong address in the settings, a cookie that the browser doesn't send, an image that doesn't start.

It is also the slowest kind, so there are few: the ways through the app that must never break ([TEST-LVL-01](test-levels.md)).

```mermaid
flowchart LR
  script["scripts/e2e.sh"] -->|"1. starts"| stack["The full local stack,<br/>from images"]
  script -->|"2. runs"| tests["e2e/: Playwright"]
  tests -->|"clicks"| stack
  tests -->|"makes users"| stack
  stack -->|"emails"| catcher["The mail catcher"]
  tests -->|"reads the link"| catcher
```

## TEST-E2E-01 The package `e2e/`

A project with a web app on a server gets it from `guide`, and from then on it belongs to the project:

| File | What it is |
|---|---|
| `package.json`, `tsconfig.json`, `oxlint.config.ts` | A package of its own, with the scripts `test` and `lint` |
| `playwright.config.ts` | Which files are tests, and what is kept when one fails |
| `addresses.config.ts` | Where everything is (TEST-E2E-02) |
| `start-page.test.ts` | The first test: the start page opens. Yours stand next to it |
| `support/people.ts`, `support/mail.ts` | Makes users (TEST-E2E-03). With a login |
| `support/administrators.ts` | Makes administrators (TEST-E2E-04). With roles, and without an operations console |

- **TEST-E2E-01a** `e2e` is a line of `packages:` in `pnpm-workspace.yaml`. Without it, `pnpm install` leaves it out.
- **TEST-E2E-01b** It has one browser, Chromium. A project that promises others adds them in `playwright.config.ts` and in `scripts/e2e.sh`.

## TEST-E2E-02 Where the addresses come from

`guide update` writes `addresses.config.ts` from `project.yml`: the addresses of `scripts/up.sh`. The environment can say others, for example those of staging:

| Variable | What |
|---|---|
| `E2E_BASE_URL` | The web app |
| `E2E_API_URL` | The API, for what a test only needs to have |
| `E2E_MAIL_URL` | The mail catcher |

- **TEST-E2E-02a** No test has an address in it. It uses `page.goto("/orders")` and the names of this file.
- **TEST-E2E-02b** They never run against production: they make users and orders.

## TEST-E2E-03 A user for each test

- **TEST-E2E-03a** Each test makes the people it needs, through the API ([DATA-SEED-03c](../data/seed-and-test-data.md)):

  ```ts
  test("a customer cancels an order", async ({ page }) => {
    await signUp(page.request, newPerson());
    await page.goto("/orders"); // logged in: the page has the cookies of page.request
    …
  });
  ```

- **TEST-E2E-03b** `signUp` opens the link of the real email, which it finds in the [mail catcher](../design/email.md) by the address. There is no secret way around the confirmation in the app: such a way
  would be in production too.
- **TEST-E2E-03c** Only the test of the login itself goes through its forms. The login has a limit for each address ([SEC-HTTP-07](../security/http.md)), and all tests come from the same one. So that test
  clicks again after a pause, like a user:

  ```ts
  await expect(async () => {
    await page.getByRole("button", { name: "Sign up" }).click();
    const next = page.getByRole("heading", { name: "Check your emails" });
    await expect(next).toBeVisible({ timeout: 2000 });
  }).toPass({ intervals: [5000], timeout: 40_000 });
  ```

- **TEST-E2E-03e** A switch that holds for everybody, such as a closed registration, is never changed while other tests run. Its tests are a Playwright project of their own, which the others name in
  `dependencies`, so it is done before they start. It puts the switch back at the end, also after a failure.
- **TEST-E2E-03d** The limit is never switched off for tests. Then the images would be other ones than those that go to the server.

The templates call Better Auth's addresses. With another login, only `signUp` changes.

## TEST-E2E-04 An administrator

`signUpAdministrator(request)` makes a user, and gives them the role with the same command as on a server: `scripts/create-admin.sh`. So the tests try that command too. With an
[operations console](../../choices/operations-console/index.md), use its command `create-super-admin` in the same way.

## TEST-E2E-05 `scripts/e2e.sh`

```bash
scripts/build.sh    # the images of the current commit
scripts/e2e.sh
```

- **TEST-E2E-05a** It gets the browser, starts the stack, runs the tests, and stops the stack also when a test fails.
- **TEST-E2E-05b** It gets the browser with `PLAYWRIGHT_SKIP_BROWSER_GC=1`. Without that, Playwright deletes the browsers of other projects on the same computer, when it can't find those projects any more.
- **TEST-E2E-05c** After a failure, `e2e/test-results/` has a recording of every step: `pnpm --dir e2e exec playwright show-trace <file>`.
- **TEST-E2E-05d** While you write a test, leave the stack running: `scripts/up.sh`, then `pnpm --dir e2e test --ui`.

## Checked with

Playwright 1.66.1 with the images of a small shop (NestJS, React, Postgres) on Windows (2026-12-25), through `scripts/e2e.sh`: the start page, signing up through the API and through the form with the link from
the email, a page that is logged in, and an administrator. Then the stack was stopped, also after a failed test. The browser was Chromium 1228, an older one that was there: downloading the right one with
`playwright install` wasn't tried to its end. Not checked: Linux, and a login service.
