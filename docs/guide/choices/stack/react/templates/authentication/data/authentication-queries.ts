import { permissionsOf } from "@shop/authorization";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "../domain/user";
import { authClient } from "./auth-client";
import type {
  ForgotPasswordValues,
  LoginValues,
  SignUpValues,
} from "./authentication-schemas";

const USER_KEY = ["user"];

/** Where the links in the emails lead. Better Auth adds `?error=…` when a link is too old. */
const afterEmail = () => `${window.location.origin}/login`;

/**
 * Who is logged in.
 *
 * @returns The query. Its data is `null` for a visitor.
 */
export function useUser() {
  return useQuery({
    queryKey: USER_KEY,
    queryFn: async (): Promise<User | null> => {
      const session = await authClient.getSession();
      if (session === null) return null;
      const { id, name, role } = session.user;
      return { id, name, permissions: permissionsOf(role) };
    },
    staleTime: 60_000, // after that, it is asked again when the user comes back to the tab
  });
}

/** Logs a user in, and loads again what a visitor saw. */
export function useLogIn() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (values: LoginValues) =>
      authClient.signIn.email({ ...values, callbackURL: afterEmail() }),
    onSuccess: () => queries.resetQueries(),
  });
}

/** Makes an account. It works after the user opened the link in the email. */
export function useSignUp() {
  return useMutation({
    mutationFn: (values: SignUpValues) =>
      authClient.signUp.email({ ...values, callbackURL: afterEmail() }),
  });
}

/** Sends a link to somebody who forgot their password. */
export function useForgotPassword() {
  return useMutation({
    mutationFn: ({ email }: ForgotPasswordValues) =>
      authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/set-password`,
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

/** Logs the user out, and forgets everything that was loaded for them. */
export function useLogOut() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: () => authClient.signOut(),
    onSuccess: () => {
      // The user's query is changed, not removed: the pages that show it would not hear of a new one.
      queries.setQueryData(USER_KEY, null);
      queries.removeQueries({
        predicate: ({ queryKey }) => queryKey[0] !== USER_KEY[0],
      });
    },
  });
}
