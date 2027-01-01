import { Outlet } from "react-router";
import { PlanNotices } from "@/features/plan";

/** The room of a usual page: not wider than somebody can read. The conversations take all of it instead. */
export function PageArea() {
  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 p-4 md:p-6">
      <PlanNotices />
      <Outlet />
    </div>
  );
}
