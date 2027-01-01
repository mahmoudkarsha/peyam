import * as z from "zod";

/** The password before the second step is turned on. */
export const passwordSchema = z.object({ password: z.string() });

/** The password and a code, before a second step that is on changes. */
export const proofSchema = passwordSchema.extend({
  code: z.string().trim().max(64),
});
