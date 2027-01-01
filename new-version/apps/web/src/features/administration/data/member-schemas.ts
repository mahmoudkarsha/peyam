import * as z from "zod";

const email = z.email().max(254);
const handle = z
  .string()
  .trim()
  .min(2)
  .max(32)
  .regex(/^[\p{L}\p{N}._-]+$/u);
const role = z.enum(["OWNER", "ADMIN", "MEMBER"]);
const locale = z.enum(["ku", "ar", "tr", "en"]);

/** An invitation. Owners are not invited: a member becomes one later. */
export const inviteSchema = z.object({
  email,
  role: z.enum(["ADMIN", "MEMBER"]),
  locale,
});

/** A member who is added with a temporary password. The page makes the password, so no field holds it. */
export const newMemberSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email,
  role,
  handle: handle.optional(),
  createsGroups: z.boolean(),
});

/** What can be changed about a member. */
export const memberChangesSchema = z.object({
  handle,
  role,
  createsGroups: z.boolean(),
});

/** A checked invitation. */
export type InviteValues = z.output<typeof inviteSchema>;
/** A checked new member. */
export type NewMemberValues = z.output<typeof newMemberSchema>;
/** Checked changes of a member. */
export type MemberChangesValues = z.output<typeof memberChangesSchema>;
