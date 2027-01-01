import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authClient } from "./auth-client";
import type { SignInValues } from "./authentication-schemas";
import { loadUser } from "./user";
import { USER_KEY } from "./user-queries";

/** The page of this app that a link in an email leads back to. */
const address = (path: string) => `${window.location.origin}${path}`;

/**
 * How a step of the login ended: `refused` is an account that isn't a super admin, whose session is ended at once,
 * and `secondFactor` asks for the code first.
 */
export type SignInResult = "loggedIn" | "refused" | "secondFactor";

/** Lets only a super admin keep the session that was just made (OPS-02a). */
async function admit(): Promise<"loggedIn" | "refused"> {
  const user = await loadUser();
  if (user?.isSuperAdmin === true) return "loggedIn";
  await authClient.signOut();
  return "refused";
}

/** Shows the pages to who was let in. */
function useLetIn() {
  const queries = useQueryClient();
  return async (result: SignInResult) => {
    if (result === "loggedIn")
      await queries.resetQueries({ queryKey: USER_KEY });
  };
}

/** Logs in with email and password. */
export function useSignIn() {
  const letIn = useLetIn();
  return useMutation({
    mutationFn: async (values: SignInValues): Promise<SignInResult> => {
      const answer = await authClient.signIn.email(values);
      return "twoFactorRedirect" in (answer ?? {}) ? "secondFactor" : admit();
    },
    onSuccess: letIn,
  });
}

/** Finishes a login with a code of the authenticator app or a recovery code. */
export function useVerifySecondFactor() {
  const letIn = useLetIn();
  return useMutation({
    mutationFn: async ({
      code,
      isRecovery,
    }: {
      code: string;
      isRecovery: boolean;
    }): Promise<SignInResult> => {
      await (isRecovery
        ? authClient.twoFactor.verifyBackupCode({ code })
        : authClient.twoFactor.verifyTotp({ code }));
      return admit();
    },
    onSuccess: letIn,
  });
}

/** Sends a link to somebody who forgot their password. */
export function useForgotPassword() {
  return useMutation({
    mutationFn: ({ email }: { email: string }) =>
      authClient.requestPasswordReset({
        email,
        redirectTo: address("/set-password"),
      }),
  });
}

/** Sets the password of whoever has the token from the link. It works once. */
export function useSetPassword() {
  return useMutation({
    mutationFn: (values: { token: string; newPassword: string }) =>
      authClient.resetPassword(values),
  });
}

/** Replaces the own password. Every other login of the user ends. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (values: { currentPassword: string; newPassword: string }) =>
      authClient.changePassword({ ...values, revokeOtherSessions: true }),
  });
}
