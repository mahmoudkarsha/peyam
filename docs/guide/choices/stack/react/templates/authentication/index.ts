/** The pages, for the router. Each is a file of its own that the browser loads when it's opened. */
export const loadLoginPage = async () => ({
  Component: (await import("./presentation/login-page")).LoginPage,
});
/** Where a visitor makes an account. */
export const loadSignUpPage = async () => ({
  Component: (await import("./presentation/sign-up-page")).SignUpPage,
});
/** Where somebody asks for a link for a new password. */
export const loadForgotPasswordPage = async () => ({
  Component: (await import("./presentation/forgot-password-page"))
    .ForgotPasswordPage,
});
/** Where that link leads, and the one of an invitation. */
export const loadSetPasswordPage = async () => ({
  Component: (await import("./presentation/set-password-page")).SetPasswordPage,
});

export { useUser } from "./data/authentication-queries";
export { RequireLogin } from "./presentation/require-login";
export { UserMenu } from "./presentation/user-menu";
