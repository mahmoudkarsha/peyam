import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import type { ReactNode } from "react";
import { Navigate, useSearchParams } from "react-router";
import { codeOf } from "@/shared/errors/error-code";
import { useUser } from "../data/user-queries";
import { nextPage } from "../domain/next-page";

/**
 * Shows a form of the login only to a visitor. Who is logged in goes on to where they wanted, also with a temporary
 * password: the page there asks for a new one. A failed question whether somebody is logged in shows the form, which says
 * itself what is wrong.
 */
export function RedirectIfLoggedIn({ children }: { children: ReactNode }) {
  const [params] = useSearchParams();
  const user = useUser();

  if (user.isPending) return <LoadingView />;
  if (user.data || codeOf(user.error) === "PASSWORD_CHANGE_REQUIRED")
    return <Navigate to={nextPage(params.get("redirect"))} replace />;
  return children;
}
