import type { MemberPermission } from "@newstarters/talk-authorization";
import { NotFoundView } from "@newstarters/talk-ui/components/not-found-view";
import { Outlet } from "react-router";
import { useUser } from "../data/user-queries";
import { can } from "../domain/user";

/** Shows the pages below it only to who may do this. For everybody else the address doesn't exist. */
export function RequirePermission({
  permission,
}: {
  permission: MemberPermission;
}) {
  const { data: user } = useUser();
  return can(user, permission) ? <Outlet /> : <NotFoundView />;
}
