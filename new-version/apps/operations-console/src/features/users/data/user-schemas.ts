import * as z from "zod";

const reason = z.string().trim().min(1).max(1000);

/** Why an account is signed out. */
export const signOutSchema = z.object({ reason });

/** Why an account is blocked, which may stay unsaid, and for how many days, which is for good when empty. */
export const blockSchema = z.object({
  reason: reason.optional(),
  days: z.number().int().min(1).max(3650).optional(),
});
