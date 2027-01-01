import {
  type AccessControl,
  createAccessControl,
} from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/admin/access";
import { finderOf, type NamesOf } from "./roles.js";

/** What can be done in the operations console, by thing. Never add one that leads to what an organization writes, sends or records (ADR 0006). */
const operations = {
  accountInvitation: ["read", "create", "delete"],
  customer: ["read", "create", "update", "delete"],
  customerOrganization: ["read", "update", "suspend"],
  customerSubscription: ["read", "update"],
  payment: ["read", "create"],
  plan: ["read", "update"],
  platformAuditLog: ["read"],
  platformJob: ["read", "retry"],
  platformOverview: ["read"],
  platformSettings: ["read", "update"],
  platformUser: ["read", "ban", "signOut"],
  registration: ["read", "update"],
} as const;

const access = createAccessControl({ ...defaultStatements, ...operations });

/** For Better Auth's admin plugin. The type is named, because in a package of its own the exact one no longer fits the plugin. */
export const personAc: AccessControl = access;

/**
 * The roles of a person. What somebody may do in an organization belongs to the membership instead, so `user`, which
 * everybody has, gives nothing (AUTHZ-CUST-03f). Only the script on the server makes a super admin (OPS-02b).
 *
 * A super admin gets none of Better Auth's own permissions, such as signing in as somebody else or choosing their password. All of that is
 * closed anyway; so it stays impossible even when a new version of the library brings a way that nobody closed yet.
 */
export const personRoles = {
  user: access.newRole({}),
  "super-admin": access.newRole(operations),
};

/** One permission of a person, such as "platformJob:read". */
export type PersonPermission = NamesOf<typeof operations>;

/** Every permission that a person has everywhere, from `users.role`. */
export const permissionsOfPerson = finderOf(operations, personRoles);
