import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { Navigate, Outlet, useLocation } from "react-router";
import { codeOf } from "@/shared/errors/error-code";
import {
  secondStepAddress,
  useSecondStepNeeded,
} from "@/shared/errors/second-step";
import { useSignedOut, useUser } from "../data/user-queries";
import { signInAddress } from "../domain/next-page";
import { ChangePasswordView } from "./change-password-view";
import { useAccountLanguage } from "./use-account-language";

/** Shows the pages below it only to somebody who is logged in and has a password of their own. */
export function RequireLogin() {
  const { pathname, search } = useLocation();
  const user = useUser();
  const signedOut = useSignedOut(user.data);
  useAccountLanguage(user.data);
  const needsSecondStep = useSecondStepNeeded();

  if (user.isPending) return <LoadingView />;
  if (codeOf(user.error) === "PASSWORD_CHANGE_REQUIRED") {
    return <ChangePasswordView />;
  }
  // With a user from before, a failed refresh doesn't throw them off the page.
  if (user.data === undefined) {
    return (
      <main className="p-4">
        <LoadError error={user.error} onRetry={() => void user.refetch()} />
      </main>
    );
  }
  if (user.data === null) {
    const to = signedOut ? "/sign-in" : signInAddress(pathname, search);
    return <Navigate to={to} replace />;
  }
  if (needsSecondStep && pathname !== "/second-step") {
    return <Navigate to={secondStepAddress(pathname, search)} replace />;
  }
  return <Outlet />;
}
