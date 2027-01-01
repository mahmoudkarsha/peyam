import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import type { Column } from "@newstarters/talk-ui/components/data-table";
import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { toDecimal } from "@newstarters/talk-ui/format/money";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { Label } from "@newstarters/talk-ui/primitives/label";
import { Textarea } from "@newstarters/talk-ui/primitives/textarea";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { errorText } from "@/shared/errors/error-text";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { type Payment, useTakeBack } from "../data/payment-queries";

/** "1,250.00 €", from the smallest unit. */
function useAmount() {
  const format = useFormat();
  return ({ amountMinor, currency }: Payment) =>
    format.money(toDecimal(amountMinor, currency), currency);
}

/**
 * The columns of the payments. In the list of all payments the first one leads to the customer; on the page of a customer it
 * is the day.
 */
export function usePaymentColumns({
  withCustomer,
  canCancel,
}: {
  withCustomer: boolean;
  canCancel: (payment: Payment) => boolean;
}): Column<Payment>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: withCustomer ? t("customers.name") : t("payments.receivedOn"),
      className: "whitespace-normal break-words",
      cell: (payment) => <What payment={payment} withCustomer={withCustomer} />,
    },
    {
      title: t("payments.amount"),
      className: "whitespace-normal",
      cell: (payment) => <Amount payment={payment} />,
    },
    ...(withCustomer
      ? [
          {
            title: t("payments.receivedOn"),
            className: "hidden md:table-cell",
            cell: ({ receivedOn }: Payment) => format.day(receivedOn),
          },
        ]
      : []),
    {
      title: t("payments.period"),
      className: "hidden lg:table-cell",
      cell: (payment) => <Period payment={payment} />,
    },
    {
      title: t("payments.recordedBy"),
      className: "hidden xl:table-cell",
      cell: ({ recordedByName }) => <bdi>{recordedByName}</bdi>,
    },
    {
      title: t("payments.actions"),
      className: "text-end",
      cell: (payment) =>
        canCancel(payment) && <CancelButton payment={payment} />,
    },
  ];
}

function What({
  payment,
  withCustomer,
}: {
  payment: Payment;
  withCustomer: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <>
      {withCustomer ? (
        <Link
          className="inline-flex min-h-6 items-center font-medium text-primary underline-offset-4 hover:underline"
          to={`/customers/${payment.customer.id}`}
        >
          <bdi>{payment.customer.name}</bdi>
        </Link>
      ) : (
        <span className="font-medium">{format.day(payment.receivedOn)}</span>
      )}
      <span className="block text-xs text-muted-foreground">
        <bdi>{payment.plan.name}</bdi> ·{" "}
        {t("payments.monthsCount", { count: payment.months })}
      </span>
      {payment.note !== undefined && (
        <span className="block text-xs text-muted-foreground">
          <bdi>{payment.note}</bdi>
        </span>
      )}
      {payment.cancelReason !== undefined && (
        <span className="block text-xs text-muted-foreground">
          {t("payments.reasonLine")} <bdi>{payment.cancelReason}</bdi>
        </span>
      )}
    </>
  );
}

function Amount({ payment }: { payment: Payment }) {
  const { t } = useTranslation();
  const amount = useAmount();
  return (
    <>
      <bdi className="font-medium tabular-nums">{amount(payment)}</bdi>
      {payment.cancelledAt !== undefined && (
        <span className="block">
          <StatusBadge tone="danger" label={t("payments.cancelled")} />
        </span>
      )}
    </>
  );
}

/** What the payment paid for. */
function Period({ payment: { paidFrom, paidUntil } }: { payment: Payment }) {
  const { t } = useTranslation();
  const format = useFormat();
  return t("payments.fromTo", {
    from: format.date(paidFrom),
    to: format.date(paidUntil),
  });
}

function CancelButton({ payment }: { payment: Payment }) {
  const { t } = useTranslation();
  const format = useFormat();
  const amount = useAmount();
  const attempt = useAttempt(errorText);
  const takeBack = useTakeBack();
  const [reason, setReason] = useState("");
  const what = {
    amount: amount(payment),
    name: payment.customer.name,
    date: format.day(payment.receivedOn),
  };
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm">
          {t("payments.cancel")}
          <span className="sr-only">
            {" "}
            {what.name} {what.amount}
          </span>
        </Button>
      }
      title={t("payments.cancelTitle")}
      description={t("payments.cancelText", what)}
      confirmLabel={t("payments.cancel")}
      onOpenChange={() => {
        setReason("");
      }}
      onConfirm={() =>
        attempt(
          takeBack.mutateAsync({
            paymentId: payment.id,
            data: reason.trim() === "" ? {} : { reason: reason.trim() },
          }),
          t("payments.cancelledDone"),
        )
      }
    >
      <ReasonField value={reason} onChange={setReason} />
    </ConfirmDialog>
  );
}

/** Why it is taken back. Nobody has to say it. */
function ReasonField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{t("payments.reason")}</Label>
      <Textarea
        id={id}
        aria-describedby={`${id}-hint`}
        maxLength={500}
        dir="auto"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t("payments.reasonHint")}
      </p>
    </div>
  );
}
