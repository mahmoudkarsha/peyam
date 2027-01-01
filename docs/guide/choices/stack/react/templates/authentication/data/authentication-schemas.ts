import * as z from "zod";

/** What the login checks. Not the length: an old password may be shorter. */
export const loginSchema = z.object({
  email: z.email(),
  password: z.string(),
});

/** What a new account needs. Typed by hand: these addresses aren't in our contract (REACT-LOGIN-03c). */
export const signUpSchema = z.object({
  name: z.string().max(100),
  email: z.email(),
  password: z.string().min(12).max(128),
});

/** Who forgot their password. */
export const forgotPasswordSchema = loginSchema.pick({ email: true });

/** A new password, with the same limits as in a new account. */
export const setPasswordSchema = signUpSchema.pick({ password: true });

/** A checked login. */
export type LoginValues = z.output<typeof loginSchema>;
/** A checked new account. */
export type SignUpValues = z.output<typeof signUpSchema>;
/** A checked address that gets a link. */
export type ForgotPasswordValues = z.output<typeof forgotPasswordSchema>;
/** A checked new password. */
export type SetPasswordValues = z.output<typeof setPasswordSchema>;
