import { Notice } from "@newstarters/talk-ui/components/notice";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { CalendarClockIcon, HardDriveIcon, LockIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { can, useUser } from "@/features/authentication";
import { useIsReadOnly, useSubscription } from "../data/plan-queries";

/**
 * What the plan means just now, quietly above a page: everybody hears that the organization is read-only. Owners and admins hear
 * of the days after the paid time, and owners of storage that is nearly full.
 */
export function PlanNotices() {
  const { t } = useTranslation();
  const format = useFormat();
  const { data: user } = useUser();
  const isReadOnly = useIsReadOnly();
  const { data: plan } = useSubscription();
  const maySee = can(user, "subscription:read");
  const storage =
    user?.activeOrganization?.role === "owner"
      ? plan?.usage.storageLevel
      : undefined;
  return (
    <div role="status" className="mb-4 grid gap-2 empty:hidden">
      {isReadOnly && (
        <Notice icon={LockIcon} tone="warning">
          {t("plan.readOnlyNotice")}
          {maySee && <PlanLink />}
        </Notice>
      )}
      {!isReadOnly && plan?.access === "REMINDER" && (
        <Notice icon={CalendarClockIcon} tone="warning">
          {t("plan.reminderNotice", {
            date: format.date(plan.paidUntil),
            until: format.date(plan.readOnlyFrom ?? plan.paidUntil),
          })}
          <PlanLink />
        </Notice>
      )}
      {storage !== undefined && storage !== "NORMAL" && (
        <Notice
          icon={HardDriveIcon}
          tone={storage === "FULL" ? "danger" : "warning"}
        >
          {t(
            storage === "FULL" ? "plan.storageFull" : "plan.storageNearlyFull",
          )}
          <PlanLink />
        </Notice>
      )}
    </div>
  );
}

function PlanLink(): ReactNode {
  const { t } = useTranslation();
  return (
    <>
      {" "}
      <Link
        className="inline-flex min-h-6 items-center font-medium underline underline-offset-4"
        to="/administration/plan"
      >
        {t("plan.link")}
      </Link>
    </>
  );
}
