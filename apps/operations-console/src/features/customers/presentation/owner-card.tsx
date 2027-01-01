import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useTranslation } from "react-i18next";
import { SectionCard } from "@/shared/ui/section-card";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";
import { type Customer, useSendLink } from "../data/customer-queries";
import { OwnerStatus } from "./owner-status";

/** The owner that the customer was made with, and a new link for one who hasn't come in yet. */
export function OwnerCard({ customer }: { customer: Customer }) {
  const { t } = useTranslation();
  const { owner } = customer;
  return (
    <SectionCard title={t("customers.owner")}>
      {owner === undefined ? (
        <p>{t("customers.noOwner")}</p>
      ) : (
        <div className="grid justify-items-start gap-2">
          <p className="break-all">
            <bdi className="font-medium">{owner.name}</bdi>
            <br />
            <bdi className="text-muted-foreground">{owner.email}</bdi>
          </p>
          <OwnerStatus status={owner.status} />
          {owner.status !== "ACTIVE" && (
            <SendLink customerId={customer.id} email={owner.email} />
          )}
        </div>
      )}
    </SectionCard>
  );
}

function SendLink({
  customerId,
  email,
}: {
  customerId: string;
  email: string;
}) {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const send = useSendLink();
  return (
    <ConfirmDialog
      trigger={<Button variant="outline">{t("customers.sendLink")}</Button>}
      title={t("customers.sendLinkTitle")}
      description={t("customers.sendLinkText", { email })}
      destructive={false}
      onConfirm={() =>
        attempt(
          send.mutateAsync({ customerId }),
          t("customers.linkSent", { email }),
        )
      }
    />
  );
}
