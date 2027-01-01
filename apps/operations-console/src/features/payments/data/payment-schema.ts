import { toMinor } from "@newstarters/talk-ui/format/money";
import * as z from "zod";

/** A payment that arrived. The amount stays a text until it is sent, in the smallest unit of its currency. */
export const paymentSchema = z
  .object({
    planId: z.string().min(1),
    months: z.number().int().min(1).max(36),
    amount: z.string().trim().min(1),
    currency: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{3}$/),
    receivedOn: z.iso.date(),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine(({ amount, currency, receivedOn }, context) => {
    if (
      /^[A-Za-z]{3}$/.test(currency) &&
      toMinor(amount, currency.toUpperCase()) === undefined
    )
      context.addIssue({
        code: "custom",
        path: ["amount"],
        message: "WRONG_FORMAT",
      });
    // The API takes no day in the future. Its day is the one of UTC.
    if (receivedOn > new Date().toISOString().slice(0, 10))
      context.addIssue({
        code: "custom",
        path: ["receivedOn"],
        message: "TOO_LARGE",
      });
  });

/** What the form of a payment starts with: one month, arrived today. */
export function newPaymentValues(planId: string) {
  return {
    planId,
    months: 1,
    amount: "",
    currency: "EUR",
    receivedOn: new Date().toISOString().slice(0, 10),
    note: "",
  };
}
