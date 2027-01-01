import * as z from "zod";

// Typed by hand: these addresses aren't in our contract (REACT-LOGIN-03c).
const newPassword = z.string().min(12).max(128);

/** What the login checks. Not the length: an old password may be shorter. */
export const signInSchema = z.object({
  email: z.email(),
  password: z.string(),
});

/** Who forgot their password. */
export const forgotPasswordSchema = signInSchema.pick({ email: true });

/** A new password, typed twice. */
export const newPasswordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine(({ password, confirm }) => password === confirm, {
    path: ["confirm"],
    error: "PASSWORDS_DIFFER",
  });

/** An own password in place of the one that is there. */
export const changePasswordSchema = z.object({
  currentPassword: z.string(),
  newPassword,
});

/** One of the recovery codes. */
export const recoveryCodeSchema = z.object({
  code: z.string().trim().max(64),
});

/** A checked login. */
export type SignInValues = z.output<typeof signInSchema>;
