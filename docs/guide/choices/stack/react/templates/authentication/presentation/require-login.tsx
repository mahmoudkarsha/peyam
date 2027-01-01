import type { Permission } from "@shop/authorization";
import { Navigate, Outlet, useLocation } from "react-router";
import { LoadError } from "@/shared/ui/components/load-error";
import { LoadingView } from "@/shared/ui/components/loading-view";
import { NotFoundView } from "@/shared/ui/components/not-found-view";
import { useUser } from "../data/authentication-queries";

/** Props of {@link RequireLogin}. */
export interface RequireLoginProps {
  /** What the user must be allowed to do. Left out: every user may open the pages. */
  needs?: Permission;
}

/** Around the pages for users, in the router. A visitor logs in first, and then comes back. */
export function RequireLogin({ needs }: RequireLoginProps) {
  const { pathname, search } = useLocation();
  const { data: user, error, refetch } = useUser();
  if (user === null) {
    const next = encodeURIComponent(pathname + search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (user === undefined) {
    if (error === null) return <LoadingView />;
    return <LoadError error={error} onRetry={() => void refetch()} />;
  }
  const isAllowed = needs === undefined || user.permissions.includes(needs);
  return isAllowed ? <Outlet /> : <NotFoundView />;
}
