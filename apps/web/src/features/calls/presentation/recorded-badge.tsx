import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useTranslation } from "react-i18next";

/** Says that the call is recorded. It stands wherever such a call is shown. */
export function RecordedBadge() {
  const { t } = useTranslation();
  return <StatusBadge tone="danger" label={t("calls.recorded")} />;
}
