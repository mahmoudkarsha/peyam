import * as z from "zod";

/** The new name of an organization. */
export const nameSchema = z.object({
  name: z.string().trim().min(1).max(120),
});

/** Why something is done, which is written to the audit log. */
export const reasonSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
});
