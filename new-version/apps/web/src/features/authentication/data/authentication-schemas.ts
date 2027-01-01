import * as z from "zod";

// Typed by hand: the addresses of the login aren't in our contract (REACT-LOGIN-03c).
const newPassword = z.string().min(12).max(128);

/** What the login checks. Not the length: an old password may be shorter. */
export const signInSchema = z.object({
  email: z.email(),
  password: z.string(),
});

/** What a new account needs. The language is the one of its emails. */
export const signUpSchema = z.object({
  name: z.string().max(100),
  email: z.email(),
  password: newPassword,
  locale: z.enum(["ku", "ar", "tr", "en"]),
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
/** A checked new account. */
export type SignUpValues = z.output<typeof signUpSchema>;

/** The account of somebody who was invited into an organization: the address is the invited one. */
export const invitationSignUpSchema = z.object({
  name: z.string().trim().min(1).max(80),
  password: newPassword,
});

/** A checked account from an invitation. */
export type InvitationSignUpValues = z.output<typeof invitationSignUpSchema>;
