/**
 * What is checked before Better Auth answers. Our own guard never sees these requests (OPS-SWITCH-01a).
 *
 * - `nobody`: nothing. There is no login yet, or it ends.
 * - `password`: somebody who has to choose a new password may, while the login is on.
 * - `person`: what our guard checks for somebody without an organization.
 */
export type PathCheck = "nobody" | "password" | "person";

/** Every address of Better Auth that is open to the outside. Any other one is refused, also one that a new version brings. */
export const OPEN_PATHS = {
  "/ok": "nobody",
  "/error": "nobody",
  "/sign-up/email": "nobody",
  "/sign-in/email": "nobody",
  "/two-factor/verify-totp": "nobody",
  "/two-factor/verify-backup-code": "nobody",
  "/verify-email": "nobody",
  "/send-verification-email": "nobody",
  "/request-password-reset": "nobody",
  "/reset-password": "nobody",
  "/reset-password/:token": "nobody",
  "/get-session": "nobody",
  "/sign-out": "nobody",
  "/change-password": "password",
  "/two-factor/enable": "person",
  "/two-factor/disable": "person",
  "/two-factor/get-totp-uri": "person",
  "/two-factor/generate-backup-codes": "person",
  // Somebody whose organization is closed can still go to another one.
  "/organization/list": "person",
  "/organization/set-active": "person",
} as const satisfies Readonly<Record<string, PathCheck>>;

/** An address of Better Auth, as `/organization/set-active`. */
export type OpenPath = keyof typeof OPEN_PATHS;

/** What is checked for this address. Undefined for one that isn't open. */
export function checkOf(path: string): PathCheck | undefined {
  return isOpen(path) ? OPEN_PATHS[path] : undefined;
}

function isOpen(path: string): path is OpenPath {
  return Object.hasOwn(OPEN_PATHS, path);
}
