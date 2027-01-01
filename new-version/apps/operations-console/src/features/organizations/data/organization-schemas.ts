import * as z from "zod";

/** Why something is done, which is written to the audit log. */
export const reasonSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
});
