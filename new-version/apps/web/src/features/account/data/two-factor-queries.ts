import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authClient, USER_KEY } from "@/features/authentication";
import { movePush } from "@/shared/push/subscription";

/** The key of a new authenticator, and the recovery codes. The second step is on after a code of it was checked. */
export function useStartTwoFactor() {
  return useMutation({
    mutationFn: (password: string) => authClient.twoFactor.enable({ password }),
  });
}

/** Turns the second step on, with a code of the authenticator that was set up. */
export function useConfirmTwoFactor() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => authClient.twoFactor.verifyTotp({ code }),
    onSuccess: () => {
      void movePush();
      return queries.invalidateQueries({ queryKey: USER_KEY });
    },
  });
}

/** Turns the second step off. */
export function useDisableTwoFactor() {
  const queries = useQueryClient();
  return useMutation({
    meta: { keepsPage: true },
    mutationFn: (password: string) =>
      authClient.twoFactor.disable({ password }),
    onSuccess: () => {
      void movePush();
      return queries.invalidateQueries({ queryKey: USER_KEY });
    },
  });
}

/** New recovery codes. The old ones stop working. */
export function useNewRecoveryCodes() {
  return useMutation({
    mutationFn: (password: string) =>
      authClient.twoFactor.generateBackupCodes({ password }),
  });
}
