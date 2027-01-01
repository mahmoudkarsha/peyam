// What we do, on the new version. The tests speak of organizations. In the new version a customer has them, and each
// customer of the tests has one.
import type * as W from "../world.ts";
import { me } from "./account.ts";
import type { Session } from "./http.ts";
import { idOf } from "./refusals.ts";
import * as shape from "./shapes.ts";

const AT = "/v1/operations";

interface Organization {
  id: string;
  customerId: string;
  name: string;
  slug: string;
  createdAt: string;
  suspendedAt?: string;
  /** How many in a list, and who in the answer about one. */
  members: number | unknown[];
}

interface Customer {
  id: string;
  name: string;
  createdAt: string;
  organizations: {
    id: string;
    name: string;
    slug: string;
    members: number;
    suspendedAt?: string;
  }[];
}

function customer(
  from: Pick<
    Organization,
    "id" | "name" | "slug" | "createdAt" | "suspendedAt" | "members"
  >,
): W.Customer {
  const { members } = from;
  return {
    id: from.id,
    name: from.name,
    slug: from.slug,
    suspended: from.suspendedAt !== undefined,
    settings: shape.notSaid,
    members: typeof members === "number" ? members : members.length,
    createdAt: from.createdAt,
  };
}

/** Somebody's login in an organization, when the owner does now what the operator did. */
export type OwnerOf = (organization: string) => Session | undefined;

/** What the operator of the platform does. */
export const operatorOf = (session: Session, ownerOf: OwnerOf): W.Operator => ({
  me: () => me(session),
  ...readingOf(session),
  ...changingOf(session, ownerOf),
  ...accountsOf(session),
});

const organization = (session: Session, id: string): Promise<Organization> =>
  session.call<Organization>("GET", `${AT}/organizations/${idOf(id)}`);

function readingOf(session: Session) {
  return {
    customers: async () =>
      (await session.all<Organization>(`${AT}/organizations`)).map(customer),
    customer: async (id) => customer(await organization(session, id)),
    statistics: async () => {
      type Overview = {
        organizations: number;
        users: number;
        onlineUsers?: number;
        messageCountLastDay: number;
      };
      const said = await session.call<Overview>("GET", `${AT}/overview`);
      return {
        organizations: said.organizations,
        people: said.users,
        online: said.onlineUsers ?? shape.notSaid,
        messagesToday: said.messageCountLastDay,
      };
    },
  } satisfies Partial<W.Operator>;
}

function changingOf(session: Session, ownerOf: OwnerOf) {
  return {
    createCustomer: async ({ name, slug, ownerEmail, ownerName }) => {
      const made = await session.call<Customer>("POST", `${AT}/customers`, {
        name,
        organizationName: name,
        organizationSlug: slug,
        ownerName,
        ownerEmail,
        ownerLocale: "ku",
        access: "INVITATION",
      });
      const [first] = made.organizations;
      if (first === undefined) throw new Error("a customer without any");
      // The old version had no plans. A new customer has a trial of the smallest one, with room for ten people.
      await session.call("PATCH", `${AT}/customers/${made.id}/subscription`, {
        extraLimits: { members: null },
      });
      return customer({ ...first, createdAt: made.createdAt });
    },
    changeCustomer: async (id, { name, suspended, maxUploadMB }) => {
      const at = `${AT}/organizations/${idOf(id)}`;
      if (name !== undefined) await session.call("PATCH", at, { name });
      if (suspended === true)
        await session.call("POST", `${at}/suspend`, { reason: "A test" });
      if (suspended === false) await session.call("POST", `${at}/unsuspend`);
      if (maxUploadMB !== undefined) {
        const owner = ownerOf(id);
        if (owner === undefined) throw new Error("the owner isn't known");
        await owner.call(
          "PATCH",
          "/v1/organization-settings",
          shape.newSettings({ maxUploadMB }),
        );
      }
      return customer(await organization(session, id));
    },
    deleteCustomer: async (id) => {
      const { customerId } = await organization(session, id);
      const at = `${AT}/customers/${customerId}`;
      // The name is written again, as in the console.
      const { name } = await session.call<Customer>("GET", at);
      await session.call("DELETE", `${at}?name=${encodeURIComponent(name)}`);
    },
  } satisfies Partial<W.Operator>;
}

function accountsOf(session: Session) {
  const at = (person: string) => `${AT}/users/${person}`;
  const reason = { reason: "A test" };
  return {
    accounts: async (email) => {
      type User = {
        email: string;
        name: string;
        role: "USER" | "SUPER_ADMIN";
        banned: boolean;
      };
      const found = await session.all<User>(
        `${AT}/users?search=${encodeURIComponent(email)}`,
      );
      return found.map((user) => ({
        email: user.email,
        name: user.name,
        operator: user.role === "SUPER_ADMIN",
        blocked: user.banned,
      }));
    },
    block: async (person) => {
      await session.call("POST", `${at(person)}/ban`, reason);
    },
    unblock: async (person) => {
      await session.call("POST", `${at(person)}/unban`);
    },
    signOutPerson: async (person) => {
      await session.call("POST", `${at(person)}/sign-out`, reason);
    },
  } satisfies Partial<W.Operator>;
}
