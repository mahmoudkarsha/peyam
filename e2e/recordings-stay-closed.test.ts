// ADR 0006, from outside: whoever runs the platform finds no recording, message, file or conversation of an organization, at no
// address of the contract. Every address is read from the contract, so a new one is tried too.
import { randomUUID } from "node:crypto";
import { type APIResponse, expect } from "@playwright/test";
import { API, WEB } from "./addresses.config.ts";
import { CONSOLE, FILES } from "./stack.config.ts";
import { Client } from "./support/client.ts";
import { type Operation, operationsInContract } from "./support/contract.ts";
import { from } from "./support/people.ts";
import { newRecording, type Recorded } from "./support/recorded.ts";
import { newOperator, newSuperAdmin } from "./support/super-admins.ts";
import { test as base } from "./support/test.ts";

/** The login of a super admin, with both steps, at the two addresses. */
interface Snooper {
  console: Client;
  web: Client;
}

const test = base.extend<object, { recorded: Recorded; snooper: Snooper }>({
  recorded: [
    async ({ playwright, platform }, use) => {
      await use(await newRecording(playwright, platform.client));
    },
    { scope: "worker", timeout: 90_000 },
  ],
  snooper: [
    async ({ playwright }, use) => {
      const person = newOperator();
      const request = await playwright.request.newContext({
        extraHTTPHeaders: from(person),
      });
      await newSuperAdmin(request, person);
      await use({
        console: new Client(request, CONSOLE, CONSOLE),
        web: new Client(request, API, WEB),
      });
      await request.dispose();
    },
    { scope: "worker", timeout: 60_000 },
  ],
});

/**
 * What everybody with an account may ask, about themselves or with the link of an invitation. All other addresses belong to an
 * organization, and a super admin is in none.
 */
const ABOUT_ONESELF = new Set([
  "GET /v1/registration",
  "GET /v1/me",
  "PATCH /v1/me",
  "GET /v1/me/sessions",
  "POST /v1/me/sessions/revoke-others",
  "POST /v1/organizations",
  "POST /v1/organization-invitations/inspect",
  "POST /v1/organization-invitations/accept",
  "POST /v1/organization-invitations/sign-up",
  "GET /v1/push-settings",
  "POST /v1/push-subscriptions",
  "POST /v1/push-devices",
]);

const isForPlatform = ({ path }: Operation): boolean =>
  path.startsWith("/v1/operations/");
const nameOf = ({ method, path }: Operation): string => `${method} ${path}`;

const OPERATIONS = operationsInContract();
const OF_PLATFORM = OPERATIONS.filter(isForPlatform);
const OF_ORGANIZATIONS = OPERATIONS.filter((each) => !isForPlatform(each));
const READS = OF_PLATFORM.filter(({ method }) => method === "GET");
const CHANGES = OF_PLATFORM.filter(({ method }) => method !== "GET");

/** To suspend, to block and to sign out ask for a reason. No other change accepts this, so nothing else of the platform changes. */
const REASON = { reason: "A test" };

/** The address with the IDs of what is really there, and an ID that nobody has for the rest. */
const addressOf = ({ path }: Operation, { ids }: Recorded): string =>
  path.replaceAll(/\{(\w+)\}/g, (_, name: string) => ids[name] ?? randomUUID());

const ask = async (
  client: Client,
  operation: Operation,
  recorded: Recorded,
): Promise<APIResponse> =>
  client.send(
    operation.method,
    addressOf(operation, recorded),
    operation.method === "GET" ? undefined : REASON,
  );

/** Looks for every secret in the whole answer. A refusal repeats the address that was asked, and that is no news. */
async function expectNothingOf(
  { secrets }: Recorded,
  answer: APIResponse,
): Promise<void> {
  const whole = (await answer.text()) + JSON.stringify(answer.headers());
  const text = whole.replaceAll(new URL(answer.url()).pathname, "");
  expect(secrets.filter((secret) => text.includes(secret))).toEqual([]);
}

test("the recording is there, and its owner can play it", ({ recorded }) => {
  expect(recorded.content).toContain("what was said");
});

test("without the signature of the link, the storage gives nothing", async ({
  recorded: { link },
  request,
}) => {
  const { pathname } = new URL(link);

  const answers = [
    await request.get(FILES + pathname),
    await request.get(CONSOLE + pathname),
  ];

  expect(answers[0]?.status()).toBe(403);
  expect(await answers[1]?.text()).not.toContain("what was said");
});

for (const operation of OF_ORGANIZATIONS) {
  test(`${nameOf(operation)} tells a super admin nothing`, async ({
    snooper,
    recorded,
  }) => {
    const answer = await ask(snooper.web, operation, recorded);
    const atConsole = await ask(snooper.console, operation, recorded);

    const allowed = ABOUT_ONESELF.has(nameOf(operation))
      ? [200, 204, 400]
      : [403, 404];
    expect(allowed).toContain(answer.status());
    expect(atConsole.status()).toBe(404);
    await expectNothingOf(recorded, answer);
    await expectNothingOf(recorded, atConsole);
  });
}

// What is read after the changes has their traces, such as in the audit log.
const IN_ORDER = [
  ...READS.map((operation) => ({ operation, when: "before the changes" })),
  ...CHANGES.map((operation) => ({ operation, when: "as a change" })),
  ...READS.map((operation) => ({ operation, when: "after the changes" })),
];
for (const { operation, when } of IN_ORDER) {
  test(`${nameOf(operation)} names nothing of an organization's calls and chats, ${when}`, async ({
    snooper,
    recorded,
  }) => {
    const answer = await ask(snooper.console, operation, recorded);
    const atWeb = await ask(snooper.web, operation, recorded);

    expect(answer.status()).toBeLessThan(500);
    expect(atWeb.status()).toBe(404);
    await expectNothingOf(recorded, answer);
  });
}

/** Addresses of the login library that would let somebody in as somebody else, or around our own rules. */
const OF_LOGIN_LIBRARY = [
  "POST /api/auth/admin/impersonate-user",
  "POST /api/auth/admin/set-user-password",
  "POST /api/auth/admin/list-user-sessions",
  "GET /api/auth/admin/list-users",
  "GET /api/auth/admin/get-user",
  "GET /api/auth/organization/get-full-organization",
  "GET /api/auth/organization/list-members",
  "GET /api/auth/organization/list-invitations",
  "POST /api/auth/organization/set-active",
];
for (const name of OF_LOGIN_LIBRARY) {
  test(`${name} makes a super admin nobody else`, async ({
    snooper,
    recorded: { ids },
  }) => {
    const [method = "", path = ""] = name.split(" ");
    const who = {
      userId: ids["userId"],
      organizationId: ids["organizationId"],
    };
    const query = new URLSearchParams(who as Record<string, string>).toString();

    const answers = await Promise.all(
      [snooper.console, snooper.web].map(async (client) =>
        method === "GET"
          ? client.send(method, `${path}?${query}`)
          : client.send(method, path, who),
      ),
    );

    expect([403, 404]).toContain(answers[0]?.status());
    expect([403, 404]).toContain(answers[1]?.status());
  });
}
