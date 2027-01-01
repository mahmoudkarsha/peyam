// What we do, on the old version.
import type * as W from "../world.ts";
import { type OldMe, me } from "./account.ts";
import type { Session } from "./http.ts";
import * as shape from "./shapes.ts";

interface OldOrganization {
  id: string;
  name: string;
  slug: string;
  suspended: boolean;
  settings: shape.OldSettings;
  memberCount: number;
  createdAt: string;
}

function customer(old: OldOrganization): W.Customer {
  const { settings, memberCount, ...rest } = old;
  return { ...rest, settings: shape.settings(settings), members: memberCount };
}

/** What the operator of the platform does. */
export const operatorOf = (session: Session): W.Operator => ({
  ...customersOf(session),
  ...accountsOf(session),
});

function customersOf(session: Session) {
  const at = "/api/platform/orgs";
  const one = async (method: string, path: string, body?: unknown) =>
    customer(await session.call<OldOrganization>(method, path, body));
  return {
    me: async () => me(await session.call<OldMe>("GET", "/api/me")),
    customers: async () =>
      (await session.call<OldOrganization[]>("GET", at)).map(customer),
    customer: (id) => one("GET", `${at}/${id}`),
    createCustomer: (body) => one("POST", at, body),
    changeCustomer: (id, change) => one("PATCH", `${at}/${id}`, change),
    deleteCustomer: async (id) => {
      await session.call("DELETE", `${at}/${id}`);
    },
    statistics: async () => {
      type Old = {
        orgs: number;
        users: number;
        online: number;
        messages24h: number;
      };
      const old = await session.call<Old>("GET", "/api/platform/stats");
      return {
        organizations: old.orgs,
        people: old.users,
        online: old.online,
        messagesToday: old.messages24h,
      };
    },
  } satisfies Partial<W.Operator>;
}

function accountsOf(session: Session) {
  const admin = async (action: string, userId: string) => {
    await session.call("POST", `/api/auth/admin/${action}`, { userId });
  };
  return {
    accounts: async (email) => {
      type Old = {
        users: {
          email: string;
          name: string;
          role?: string | null;
          banned?: boolean | null;
        }[];
      };
      const query = new URLSearchParams({
        searchValue: email,
        searchField: "email",
      });
      const old = await session.call<Old>(
        "GET",
        `/api/auth/admin/list-users?${query.toString()}`,
      );
      return old.users.map((u) => ({
        email: u.email,
        name: u.name,
        operator: u.role === "admin",
        blocked: u.banned === true,
      }));
    },
    block: (person) => admin("ban-user", person),
    unblock: (person) => admin("unban-user", person),
    signOutPerson: (person) => admin("revoke-user-sessions", person),
  } satisfies Partial<W.Operator>;
}
