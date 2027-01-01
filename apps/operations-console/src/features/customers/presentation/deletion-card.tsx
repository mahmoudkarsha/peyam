import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Notice } from "@newstarters/talk-ui/components/notice";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { TriangleAlertIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SectionCard } from "@/shared/ui/section-card";
import { errorText } from "@/shared/errors/error-text";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import {
  type Customer,
  useBringCustomerBack,
  useRemoveCustomer,
} from "../data/customer-queries";
import { erasedFromIfDeleted } from "../domain/erasing";

const CONSEQUENCES = ["closed", "undo", "erased", "payments"] as const;

/** Deleting a customer: what happens, and when. A deleted one can be brought back until it is erased. */
export function DeletionCard({ customer }: { customer: Customer }) {
  const { t } = useTranslation();
  return customer.deletedAt === undefined ? (
    <SectionCard title={t("deletion.title")}>
      <div className="grid gap-3">
        <ul className="list-disc space-y-1 ps-5 text-sm">
          {CONSEQUENCES.map((key) => (
            <li key={key}>{t(`deletion.${key}`)}</li>
          ))}
        </ul>
        <Delete customer={customer} />
      </div>
    </SectionCard>
  ) : (
    <Deleted customer={customer} />
  );
}

function Delete({ customer: { id, name } }: { customer: Customer }) {
  const { t } = useTranslation();
  const format = useFormat();
  const attempt = useAttempt(errorText);
  const remove = useRemoveCustomer();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive" className="justify-self-start">
          {t("deletion.delete")}
        </Button>
      }
      title={t("deletion.deleteTitle", { name })}
      description={t("deletion.deleteText", {
        date: format.date(erasedFromIfDeleted()),
      })}
      confirmText={name}
      confirmLabel={t("deletion.delete")}
      onConfirm={() =>
        attempt(
          remove.mutateAsync({ customerId: id, params: { name } }),
          t("deletion.done"),
        )
      }
    />
  );
}

function Deleted({
  customer: { id, name, erasedFrom },
}: {
  customer: Customer;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const attempt = useAttempt(errorText);
  const bringBack = useBringCustomerBack();
  return (
    <Notice
      icon={TriangleAlertIcon}
      tone="danger"
      action={
        <ConfirmDialog
          trigger={<Button variant="outline">{t("deletion.restore")}</Button>}
          title={t("deletion.restoreTitle", { name })}
          description={t("deletion.restoreText")}
          destructive={false}
          confirmLabel={t("deletion.restore")}
          onConfirm={() =>
            attempt(
              bringBack.mutateAsync({ customerId: id }),
              t("deletion.restored"),
            )
          }
        />
      }
    >
      {erasedFrom === undefined
        ? t("deletion.deleted")
        : t("deletion.notice", { date: format.date(erasedFrom) })}
    </Notice>
  );
}
