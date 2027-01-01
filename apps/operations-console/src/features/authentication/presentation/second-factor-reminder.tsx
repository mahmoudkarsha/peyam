import { ShieldAlertIcon } from "lucide-react";
import { Notice } from "@newstarters/talk-ui/components/notice";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useUser } from "../data/user-queries";

/** On every page while the second step is off (OPS-04b). */
export function SecondFactorReminder() {
  const { t } = useTranslation();
  const { data: user } = useUser();
  if (!user || user.hasSecondFactor) return null;
  return (
    <div className="mb-6">
      <Notice icon={ShieldAlertIcon} tone="warning">
        {t("authentication.reminder")}{" "}
        <Link
          className="inline-flex min-h-6 items-center font-medium underline underline-offset-4"
          to="/account"
        >
          {t("authentication.reminderLink")}
        </Link>
      </Notice>
    </div>
  );
}
