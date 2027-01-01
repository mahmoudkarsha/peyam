import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGetRegistration } from "@/shared/http";
import { movePush } from "@/shared/push/subscription";
import { authClient } from "./auth-client";
import type { SignInValues, SignUpValues } from "./authentication-schemas";
import { USER_KEY } from "./user-queries";

/** The page of this app that a link in an email leads back to. */
const address = (path: string) => `${window.location.origin}${path}`;

/** What the login answers when the account has a second factor: no session yet. */
export interface SignInResult {
  needsSecondFactor: boolean;
}

/** Logs in with email and password. */
export function useSignIn(next: string) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (values: SignInValues): Promise<SignInResult> => {
      const answer = await authClient.signIn.email({
        ...values,
        callbackURL: address(next),
      });
      return { needsSecondFactor: "twoFactorRedirect" in (answer ?? {}) };
    },
    onSuccess: async ({ needsSecondFactor }) => {
      if (!needsSecondFactor)
        await queries.resetQueries({ queryKey: USER_KEY });
    },
  });
}

/** Makes an account. It works after the user opened the link in the email. */
export function useSignUp(next: string, invite: string | undefined) {
  return useMutation({
    mutationFn: (values: SignUpValues) =>
      authClient.signUp.email(
        { ...values, callbackURL: address(next) },
        { headers: invite === undefined ? {} : { "x-invite-token": invite } },
      ),
  });
}

/** Sends the email that confirms an address once more. */
export function useResendVerification(next: string) {
  return useMutation({
    mutationFn: (email: string) =>
      authClient.sendVerificationEmail({ email, callbackURL: address(next) }),
  });
}

/** Sends a link to somebody who forgot their password. */
export function useForgotPassword() {
  return useMutation({
    mutationFn: ({ email }: { email: string }) =>
      authClient.requestPasswordReset({
        email,
        redirectTo: address("/reset-password"),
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

/** Replaces the password, also a temporary one that somebody else made. Every other login of the user ends. */
export function useChangePassword() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (values: { currentPassword: string; newPassword: string }) =>
      authClient.changePassword({ ...values, revokeOtherSessions: true }),
    onSuccess: () => {
      void movePush();
      return queries.resetQueries({ queryKey: USER_KEY });
    },
  });
}

/** Finishes a login with a code of the authenticator app or a recovery code. */
export function useVerifySecondFactor() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      isRecovery,
    }: {
      code: string;
      isRecovery: boolean;
    }) =>
      isRecovery
        ? authClient.twoFactor.verifyBackupCode({ code })
        : authClient.twoFactor.verifyTotp({ code }),
    onSuccess: () => queries.resetQueries({ queryKey: USER_KEY }),
  });
}

/** Whether people can sign up, and who an invitation is for. */
export function useRegistration(invite: string | undefined) {
  const query = useGetRegistration(
    invite === undefined ? undefined : { inviteToken: invite },
  );
  return {
    data: query.data,
    // Only the first question is waited for: asking again after a failure must not take the form away.
    isAsking: query.isFetching && !query.isFetched,
  };
}
