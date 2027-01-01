export { authClient } from "./data/auth-client";
export { useChangeMe } from "./data/change-me";
export { useFirstPassword } from "./data/first-password";
export { type MemberProfile, useOwnProfile } from "./data/own-profile";
export { USER_KEY, useLogOut, useUser } from "./data/user-queries";
export type { Membership, Role, User } from "./domain/user";
export { nextPage, signInAddress } from "./domain/next-page";
export { can } from "./domain/user";
export { ChangePasswordForm } from "./presentation/change-password-form";
export { RequireLogin } from "./presentation/require-login";
export { RequirePermission } from "./presentation/require-permission";
export { UserMenu } from "./presentation/user-menu";

/** Loads the page when its address is opened. */
export const loadSignInPage = async () => ({
  Component: (await import("./presentation/sign-in-page")).SignInPage,
});
/** Loads the page when its address is opened. */
export const loadSignUpPage = async () => ({
  Component: (await import("./presentation/sign-up-page")).SignUpPage,
});
/** Loads the page when its address is opened. */
export const loadVerifyEmailPage = async () => ({
  Component: (await import("./presentation/verify-email-page")).VerifyEmailPage,
});
/** Loads the page when its address is opened. */
export const loadForgotPasswordPage = async () => ({
  Component: (await import("./presentation/forgot-password-page"))
    .ForgotPasswordPage,
});
/** Loads the page when its address is opened. */
export const loadResetPasswordPage = async () => ({
  Component: (await import("./presentation/reset-password-page"))
    .ResetPasswordPage,
});
/** Loads the page when its address is opened. */
export const loadTwoFactorPage = async () => ({
  Component: (await import("./presentation/two-factor-page")).TwoFactorPage,
});
/** Loads the page when its address is opened. */
export const loadAcceptInvitationPage = async () => ({
  Component: (await import("./presentation/accept-invitation-page"))
    .AcceptInvitationPage,
});
