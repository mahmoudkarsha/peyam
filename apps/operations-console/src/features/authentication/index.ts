export { authClient } from "./data/auth-client";
export { useChangePassword } from "./data/authentication-queries";
export { changePasswordSchema } from "./data/authentication-schemas";
export { USER_KEY, useLogOut, useUser } from "./data/user-queries";
export { nextPage, signInAddress } from "./domain/next-page";
export type { User } from "./domain/user";
export { RequireSuperAdmin } from "./presentation/require-super-admin";
export { SecondFactorReminder } from "./presentation/second-factor-reminder";
export { UserMenu } from "./presentation/user-menu";

/** Loads the page when its address is opened. */
export const loadSignInPage = async () => ({
  Component: (await import("./presentation/sign-in-page")).SignInPage,
});
/** Loads the page when its address is opened. */
export const loadTwoFactorPage = async () => ({
  Component: (await import("./presentation/two-factor-page")).TwoFactorPage,
});
/** Loads the page when its address is opened. */
export const loadForgotPasswordPage = async () => ({
  Component: (await import("./presentation/forgot-password-page"))
    .ForgotPasswordPage,
});
/** Loads the page when its address is opened. */
export const loadSetPasswordPage = async () => ({
  Component: (await import("./presentation/set-password-page")).SetPasswordPage,
});
