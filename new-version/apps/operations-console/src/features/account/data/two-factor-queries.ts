import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authClient, USER_KEY } from "@/features/authentication";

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
    onSuccess: () => queries.invalidateQueries({ queryKey: USER_KEY }),
  });
}

/** What the API asks a super admin before a second step that is on changes: also a code of the app, or a recovery code. */
export interface TwoFactorProof {
  password: string;
  code: string;
}

// Better Auth's types don't know the code. It is sent along with the password.

/** Turns the second step off. */
export function useDisableTwoFactor() {
  const queries = useQueryClient();
  return useMutation({
    meta: { keepsPage: true },
    mutationFn: (proof: TwoFactorProof) => authClient.twoFactor.disable(proof),
    onSuccess: () => queries.invalidateQueries({ queryKey: USER_KEY }),
  });
}

/** New recovery codes. The old ones stop working. */
export function useNewRecoveryCodes() {
  return useMutation({
    mutationFn: (proof: TwoFactorProof) =>
      authClient.twoFactor.generateBackupCodes(proof),
  });
}
