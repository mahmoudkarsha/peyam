import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { useEffect } from "react";
import { Navigate, Outlet } from "react-router";
import { useUser } from "@/features/authentication";
import { useFollowOrganization } from "../data/follow-organization";
import { useSwitchOrganization } from "../data/organization-queries";

/**
 * Shows the pages below it only with an organization to work in. With one that is not chosen yet, such as after a new login, the
 * first becomes active.
 */
export function RequireOrganization() {
  const { data: user } = useUser();
  const { mutate, isIdle, error, reset } = useSwitchOrganization();
  const firstId = user?.organizations[0]?.id;
  const needsChoice =
    user?.activeOrganization === undefined && firstId !== undefined;
  useFollowOrganization(user?.activeOrganization?.id);

  useEffect(() => {
    if (needsChoice && isIdle)
      mutate({ organizationId: firstId, to: location.pathname });
  }, [needsChoice, isIdle, firstId, mutate]);

  if (!user) return <LoadingView />;
  if (firstId === undefined) return <Navigate to="/no-organization" replace />;
  // Trying again: idle once more, so that the effect asks again.
  if (needsChoice && error) return <LoadError error={error} onRetry={reset} />;
  return needsChoice ? <LoadingView /> : <Outlet />;
}

/** The page for somebody without an organization is only for them. */
export function RequireNoOrganization() {
  const { data: user } = useUser();
  return user?.organizations.length === 0 ? (
    <Outlet />
  ) : (
    <Navigate to="/" replace />
  );
}
