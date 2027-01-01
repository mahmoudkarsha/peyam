/** The API takes passwords from this length on. */
export const MIN_PASSWORD_LENGTH = 12;

const LONG = 16;

/** How good a new password is. The first three aren't accepted. */
export type PasswordStrength =
  "empty" | "tooShort" | "isEmail" | "fair" | "strong" | "veryStrong";

/** How many of the four bars are filled. */
export const BARS: Record<PasswordStrength, number> = {
  empty: 0,
  tooShort: 1,
  isEmail: 1,
  fair: 2,
  strong: 3,
  veryStrong: 4,
};

/** Judges a new password. The bars only encourage more than the API asks for. */
export function assessPassword(password: string, email = ""): PasswordStrength {
  if (password === "") return "empty";
  if (password.length < MIN_PASSWORD_LENGTH) return "tooShort";
  if (password.toLowerCase() === email.trim().toLowerCase()) return "isEmail";
  if (!/\p{N}/u.test(password)) return "fair";
  const extras = [
    /\p{Lu}/u.test(password) && /\p{Ll}/u.test(password),
    /[^\p{L}\p{N}]/u.test(password),
    password.length >= LONG,
  ].filter(Boolean).length;
  return extras >= 2 ? "veryStrong" : "strong";
}
