/** Only for this computer: `scripts/seed.sh` refuses every other database (DATA-SEED-02d). */
export const EXAMPLE_PASSWORD = "local-only-password";

/** One person for each role, all in the same organization. */
export const EXAMPLE_MEMBERS = [
  { role: "owner", name: "Olivia Owner", email: "owner@example.test" },
  { role: "admin", name: "Adam Admin", email: "admin@example.test" },
  { role: "member", name: "Mia Member", email: "member@example.test" },
] as const;

/** Whoever runs the platform. They are in no organization. */
export const EXAMPLE_SUPER_ADMIN = {
  name: "Sara Super",
  email: "super-admin@example.test",
};

/**
 * The secret of their second step, which every super admin needs. The app on a phone gets it as Base32:
 * `NRXWGYLMFVXW43DZFVSXQYLNOBWGKLLTMVRXEZLU`.
 */
export const EXAMPLE_SECOND_STEP = "local-only-example-secret";

/** The customer that the members work for. */
export const EXAMPLE_ORGANIZATION = {
  customerId: "0192f4a1-0000-7000-8000-0000000000c1",
  id: "0192f4a1-0000-7000-8000-0000000000a1",
  name: "Example Bakery",
  slug: "example-bakery",
};
