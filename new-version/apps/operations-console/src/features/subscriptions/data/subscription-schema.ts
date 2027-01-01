import * as z from "zod";

const limitChoice = z.enum(["PLAN", "OWN", "UNLIMITED"]);

/** The form of the plan of a customer. An own limit needs its number. */
export const subscriptionSchema = z
  .object({
    planId: z.string().min(1),
    paidUntil: z.iso.date(),
    isCancelled: z.boolean(),
    membersChoice: limitChoice,
    members: z.number().int().min(1).max(1_000_000).optional(),
    storageChoice: limitChoice,
    storage: z.number().positive().max(900_000).optional(),
    recordingChoice: z.enum(["PLAN", "ON", "OFF"]),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine((values, context) => {
    for (const name of ["members", "storage"] as const) {
      if (values[`${name}Choice`] === "OWN" && values[name] === undefined)
        context.addIssue({
          code: "custom",
          path: [name],
          message: "REQUIRED",
        });
    }
  });
