import {
  type AccessControl,
  createAccessControl,
} from "better-auth/plugins/access";
import {
  adminAc,
  defaultStatements,
  memberAc as basicAc,
  ownerAc,
} from "better-auth/plugins/organization/access";
import { finderOf, type NamesOf } from "./roles.js";

/** Everything that can be done with an organization's data, by thing. */
const things = {
  auditLog: ["read"],
  call: ["read", "create"],
  // `create` is a conversation with one other person, `createGroup` a group or a channel.
  conversation: ["read", "create", "createGroup", "update", "delete"],
  file: ["read", "create", "delete"],
  member: ["read", "create", "update", "delete"],
  memberProfile: ["read", "update"],
  message: ["read", "create", "update", "delete"],
  // Better Auth's own two, and a further organization for the same customer.
  organization: ["create", "update", "delete"],
  organizationSettings: ["read", "update"],
  recording: ["read", "delete"],
  recordingSettings: ["update"],
} as const;

const statements = { ...defaultStatements, ...things } as const;
const access = createAccessControl(statements);

/** For Better Auth's organization plugin (AUTHZ-ROLE-02). */
export const memberAc: AccessControl = access;

/** What somebody may do with one conversation, message or file is decided there: only its members get to it at all. */
const member = {
  call: things.call,
  conversation: ["read", "create", "update", "delete"],
  file: things.file,
  member: ["read"],
  message: things.message,
  organizationSettings: ["read"],
} as const;

const admin = {
  ...member,
  auditLog: things.auditLog,
  conversation: things.conversation,
  member: things.member,
  memberProfile: things.memberProfile,
} as const;

/** The roles of a member. Each has everything that the one before it has. Recordings belong to the owners alone (ADR 0006). */
export const memberRoles = {
  member: access.newRole({ ...basicAc.statements, ...member }),
  admin: access.newRole({ ...adminAc.statements, ...admin }),
  owner: access.newRole({ ...ownerAc.statements, ...things }),
};

/** One permission of a member, such as "conversation:read". */
export type MemberPermission = NamesOf<typeof statements>;

/** Every permission that a member has in their organization, from `members.role`. */
export const permissionsOfMember = finderOf(statements, memberRoles);
