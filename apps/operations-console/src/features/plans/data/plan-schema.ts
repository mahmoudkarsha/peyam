import { toMinor } from "@newstarters/talk-ui/format/money";
import * as z from "zod";

/** A plan as its form takes it. An empty limit means no limit, an empty price none. */
export const planSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().max(300).optional(),
    price: z.string().trim().optional(),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/)
      .optional(),
    trialDays: z.number().int().min(0).max(365),
    members: z.number().int().min(1).max(1_000_000).optional(),
    storage: z.number().positive().max(900_000).optional(),
    recording: z.boolean(),
    isVisible: z.boolean(),
  })
  .superRefine(({ price, currency }, context) => {
    if (price === undefined) return;
    if (currency === undefined) {
      context.addIssue({
        code: "custom",
        path: ["currency"],
        message: "REQUIRED",
      });
    } else if (
      /^[A-Za-z]{3}$/.test(currency) &&
      toMinor(price, currency.toUpperCase()) === undefined
    ) {
      context.addIssue({
        code: "custom",
        path: ["price"],
        message: "WRONG_FORMAT",
      });
    }
  });

/** A checked plan of the form. */
export type PlanValues = z.output<typeof planSchema>;
