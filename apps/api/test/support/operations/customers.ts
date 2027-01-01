import { randomUUID } from "node:crypto";
import type { TestApp } from "../app.js";
import type { Person } from "../people.js";
import { Browser } from "../sign-up.js";

export const CUSTOMERS = "/v1/operations/customers";

/** The password that a super admin tells a new owner. */
export const TEMPORARY = "a-temporary-password-42";

/** A customer, as the operations console gets it. */
export interface CustomerAnswer {
  readonly id: string;
  readonly owner: { readonly userId: string; readonly status: string };
  readonly organizations: readonly {
    readonly id: string;
    readonly suspendedAt?: string;
  }[];
}

/** What a super admin types in for a new customer. */
export function newCustomer(more: object = {}) {
  const id = randomUUID();
  return {
    name: "Acme",
    organizationName: "Acme",
    organizationSlug: `c-${id}`,
    ownerName: "Mia Owner",
    ownerEmail: `${id}@example.test`,
    access: "INVITATION",
    ...more,
  };
}

/** Makes a customer. */
export async function makeCustomer(
  admin: Person,
  body = newCustomer(),
): Promise<CustomerAnswer> {
  const answer = await admin.post(CUSTOMERS, body).expect(201);
  return answer.body as CustomerAnswer;
}

/** A customer, with its owner at the web app. */
export interface OwnerInBrowser {
  readonly customer: CustomerAnswer;
  readonly organizationId: string;
  readonly email: string;
  readonly browser: Browser;
}

/** A customer whose owner has logged in with the temporary password, and has replaced it. */
export async function customerWithOwner(
  test: TestApp,
  admin: Person,
): Promise<OwnerInBrowser> {
  const body = newCustomer({
    access: "PASSWORD",
    temporaryPassword: TEMPORARY,
  });
  const customer = await makeCustomer(admin, body);
  const browser = new Browser(test);
  const { ownerEmail: email } = body;
  await browser.signIn(email, TEMPORARY);
  const changed = await browser.send().post("/api/auth/change-password", {
    currentPassword: TEMPORARY,
    newPassword: "a-password-of-my-own-42",
    revokeOtherSessions: true,
  });
  browser.keep(changed);
  return {
    customer,
    organizationId: customer.organizations[0]?.id ?? "",
    email,
    browser,
  };
}
