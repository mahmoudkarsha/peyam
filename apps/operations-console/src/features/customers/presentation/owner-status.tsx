import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useTranslation } from "react-i18next";
import type { Customer } from "../data/customer-queries";

const TONES = {
  INVITED: "warning",
  PASSWORD_CHANGE_REQUIRED: "warning",
  ACTIVE: "success",
} as const;

/** Whether the owner has come in yet. */
export function OwnerStatus({
  status,
}: {
  status: NonNullable<Customer["owner"]>["status"];
}) {
  const { t } = useTranslation();
  return (
    <StatusBadge tone={TONES[status]} label={t(`customers.status.${status}`)} />
  );
}
