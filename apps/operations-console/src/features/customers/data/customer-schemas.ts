import * as z from "zod";

const text = z.string().trim().min(1).max(120);

/** What a new customer needs. The temporary password is made by the page, so no field holds it. */
export const newCustomerSchema = z.object({
  name: text,
  organizationName: text,
  organizationSlug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  ownerName: text,
  ownerEmail: z.email().max(320),
  ownerLocale: z.enum(["ku", "ar", "tr", "en"]),
  access: z.enum(["INVITATION", "PASSWORD"]),
  maxOrganizations: z.number().int().min(1).max(1000),
});

/** How many organizations a customer may have. */
export const limitSchema = newCustomerSchema.pick({ maxOrganizations: true });

/** A checked new customer. */
export type NewCustomerValues = z.output<typeof newCustomerSchema>;
