import {
  type Browser,
  type BrowserContextOptions,
  expect,
  type Page,
  test as base,
} from "@playwright/test";
import { API, WEB } from "../addresses.config.ts";
import { CONSOLE } from "../stack.config.ts";
import { Client } from "./client.ts";
import { type Customer, newCustomer, newMember } from "./offices.ts";
import { from, newPerson, type Person } from "./people.ts";
import { newOperator, newSuperAdmin, type SuperAdmin } from "./super-admins.ts";

/** Somebody in front of a browser of their own. */
export interface Visitor {
  page: Page;
  /** Their requests to the API, with the login of the browser. */
  client: Client;
}

/** Opens a browser for somebody. */
export type Visit = (
  person: Person,
  options?: BrowserContextOptions,
) => Promise<Visitor>;

/** A customer with an owner and a member, both signed in, each in front of a browser. */
export interface Office {
  customer: Customer;
  owner: Visitor & { person: Person };
  member: Visitor & { person: Person; userId: string };
}

/** Who runs the platform, and their requests to the console's part of the API. */
export interface Platform {
  admin: SuperAdmin;
  client: Client;
}

interface ForEachTest {
  visit: Visit;
  office: Office;
}

/** Playwright's `test`, with people. */
export const test = base.extend<ForEachTest, { platform: Platform }>({
  platform: [
    async ({ playwright }, use) => {
      const person = newOperator();
      const request = await playwright.request.newContext({
        extraHTTPHeaders: from(person),
      });
      const admin = await newSuperAdmin(request, person);
      await use({ admin, client: new Client(request, CONSOLE, CONSOLE) });
      await request.dispose();
    },
    { scope: "worker" },
  ],

  visit: async ({ browser }, use) => {
    const close: (() => Promise<void>)[] = [];
    const blocked: string[] = [];
    await use(async (person, options) => {
      const visitor = await open(browser, person, options);
      visitor.page.on("console", (line) => {
        if (line.text().includes("Content Security Policy"))
          blocked.push(line.text());
      });
      close.push(async () => visitor.page.context().close());
      return visitor;
    });
    await Promise.all(close.map(async (each) => each()));
    expect(blocked, "what the gateway's policy blocked").toEqual([]);
  },

  office: async ({ platform, visit }, use) => {
    const boss = newPerson("Rojda Owner");
    const colleague = newPerson("Mîrza Member");
    const owner = await visit(boss);
    const member = await visit(colleague);
    const customer = await newCustomer(platform.client, owner.client, boss);
    const { userId } = await newMember(
      owner.client,
      member.client,
      customer,
      colleague,
    );
    await use({
      customer,
      owner: { ...owner, person: boss },
      member: { ...member, person: colleague, userId },
    });
  },
});

async function open(
  browser: Browser,
  person: Person,
  options: BrowserContextOptions = {},
): Promise<Visitor> {
  const context = await browser.newContext({
    locale: "en-US",
    permissions: ["microphone", "camera"],
    extraHTTPHeaders: from(person),
    ...options,
  });
  const client = new Client(context.request, API, WEB);
  return { page: await context.newPage(), client };
}
