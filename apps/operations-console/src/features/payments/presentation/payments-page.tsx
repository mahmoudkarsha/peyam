import { DataTable } from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { BanknoteIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useListAddress } from "@/shared/ui/list-address";
import { usePayments } from "../data/payment-queries";
import { usePaymentColumns } from "./payment-columns";

/** `/payments`: every payment that was recorded. A new one is recorded on the page of its customer. */
export function PaymentsPage() {
  const { t } = useTranslation();
  const { value } = useListAddress();
  const payments = usePayments({ cursor: value("cursor") });
  const columns = usePaymentColumns({
    withCustomer: true,
    canCancel: ({ cancelledAt }) => cancelledAt === undefined,
  });
  return (
    <>
      <PageHeader
        title={t("menu.payments")}
        description={t("payments.description")}
      />
      <DataTable
        label={t("menu.payments")}
        columns={columns}
        query={payments}
        rowKey={({ id }) => id}
        empty={<EmptyState icon={BanknoteIcon} title={t("payments.none")} />}
      />
      <Pager nextCursor={payments.data?.nextCursor} />
    </>
  );
}
