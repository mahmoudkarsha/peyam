import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { Navigate, Outlet, useLocation } from "react-router";
import {
  secondStepAddress,
  useSecondStepNeeded,
} from "@/shared/errors/second-step";
import { useSignedOut, useUser } from "../data/user-queries";
import { signInAddress } from "../domain/next-page";
import { NotAuthorized } from "./not-authorized";

/** Shows the pages below it only to a super admin (OPS-01d: the API checks every call again). */
export function RequireSuperAdmin() {
  const { pathname, search } = useLocation();
  const user = useUser();
  const signedOut = useSignedOut(user.data);
  const needsSecondStep = useSecondStepNeeded();

  if (user.isPending) return <LoadingView />;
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
  if (!user.data.isSuperAdmin) return <NotAuthorized />;
  if (needsSecondStep && pathname !== "/second-step") {
    return <Navigate to={secondStepAddress(pathname, search)} replace />;
  }
  return <Outlet />;
}
