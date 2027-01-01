import { DataTable } from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { BanknoteIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListAddress } from "@/shared/ui/list-address";
import { SectionCard } from "@/shared/ui/section-card";
import { usePayments } from "../data/payment-queries";
import { usePaymentColumns } from "./payment-columns";
import { type Payer, RecordPaymentDialog } from "./record-payment-dialog";

/** What one customer paid, and where the next payment is recorded. Only their newest payment can be taken back. */
export function CustomerPaymentsCard({
  customerId,
  payer,
  isDeleted,
}: {
  customerId: string;
  /** Missing until their plan is loaded. */
  payer: Payer | undefined;
  isDeleted: boolean;
}) {
  const { t } = useTranslation();
  const { value } = useListAddress();
  const cursor = value("cursor");
  const payments = usePayments({ customerId, cursor });
  const newest = payments.data?.items.find(
    ({ cancelledAt }) => cancelledAt === undefined,
  );
  const columns = usePaymentColumns({
    withCustomer: false,
    // The newest of all stands on the first page.
    canCancel: ({ id }) =>
      !isDeleted && cursor === undefined && id === newest?.id,
  });
  return (
    <SectionCard title={t("menu.payments")}>
      <div className="grid gap-4">
        {!isDeleted && payer && <Record payer={payer} />}
        <div className="min-w-0">
          <DataTable
            label={t("menu.payments")}
            columns={columns}
            query={payments}
            rowKey={({ id }) => id}
            empty={
              <EmptyState icon={BanknoteIcon} title={t("payments.none")} />
            }
          />
          <Pager nextCursor={payments.data?.nextCursor} />
        </div>
      </div>
    </SectionCard>
  );
}

function Record({ payer }: { payer: Payer }) {
  const { t } = useTranslation();
  const [isRecording, setRecording] = useState(false);
  return (
    <>
      <Button
        className="justify-self-start"
        onClick={() => {
          setRecording(true);
        }}
      >
        {t("payments.record")}
      </Button>
      {isRecording && (
        <RecordPaymentDialog
          payer={payer}
          onClose={() => {
            setRecording(false);
          }}
        />
      )}
    </>
  );
}
