import { randomUUID } from "node:crypto";
import type { Client } from "./client.ts";
import type { Person } from "./people.ts";

/** A customer with its only organization. Its owner has signed in already. */
export interface Customer {
  id: string;
  name: string;
  organizationId: string;
}

/** Somebody in an organization. */
export interface Member extends Person {
  userId: string;
}

/** A password that somebody else makes, for the first login only. */
export const temporaryPassword = (): string =>
  `for-the-first-day-${randomUUID()}`;

/** A name that no other customer has. */
export const newCustomerName = (): string =>
  `Bakery ${randomUUID().slice(0, 8)}`;

/** Makes a customer as the console does, and lets its owner in through `owner`, who chooses a password. */
export async function newCustomer(
  platform: Client,
  owner: Client,
  person: Person,
): Promise<Customer> {
  const name = newCustomerName();
  const password = temporaryPassword();
  const made = await platform.call<{
    id: string;
    organizations: { id: string }[];
  }>("POST", "/v1/operations/customers", {
    name,
    organizationName: name,
    organizationSlug: name.toLowerCase().replace(" ", "-"),
    ownerName: person.name,
    ownerEmail: person.email,
    ownerLocale: "en",
    access: "PASSWORD",
    temporaryPassword: password,
  });
  const organizationId = made.organizations[0]?.id ?? "";
  await owner.signInFirst(person, password, organizationId);
  return { id: made.id, name, organizationId };
}

/** Somebody more in the organization of `owner`. They come in through `member`, and choose a password. */
export async function newMember(
  owner: Client,
  member: Client,
  customer: Customer,
  person: Person,
): Promise<Member> {
  const password = temporaryPassword();
  const { userId } = await owner.call<{ userId: string }>(
    "POST",
    "/v1/members",
    {
      name: person.name,
      email: person.email,
      handle: person.handle,
      role: "MEMBER",
      temporaryPassword: password,
    },
  );
  await member.signInFirst(person, password, customer.organizationId);
  return { ...person, userId };
}
