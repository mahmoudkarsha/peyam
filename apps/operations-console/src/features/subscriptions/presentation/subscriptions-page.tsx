import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { formatStorage } from "@newstarters/talk-ui/format/storage";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { Label } from "@newstarters/talk-ui/primitives/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@newstarters/talk-ui/primitives/select";
import { ReceiptIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useListAddress } from "@/shared/ui/list-address";
import {
  type CustomerSubscription,
  useSubscriptions,
} from "../data/subscription-queries";
import { PlanStateBadges } from "./plan-state";
import { useUsedOf } from "./usage";

const FILTERS = ["ALL", "ENDS_SOON", "LATE", "STORAGE_NEARLY_FULL"] as const;

/** `/subscriptions`: what every customer has, what ends soon first. */
export function SubscriptionsPage() {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const filter = FILTERS.find((name) => name === value("filter")) ?? "ALL";
  const subscriptions = useSubscriptions({
    filter: filter === "ALL" ? undefined : filter,
    cursor: value("cursor"),
  });
  const columns = useColumns();
  return (
    <>
      <PageHeader
        title={t("menu.subscriptions")}
        description={t("subscriptions.description")}
      />
      <Filter
        value={filter}
        onChange={(next) => {
          change("filter", next === "ALL" ? "" : next);
        }}
      />
      <DataTable
        label={t("menu.subscriptions")}
        columns={columns}
        query={subscriptions}
        rowKey={({ customer }) => customer.id}
        empty={<EmptyState icon={ReceiptIcon} title={t("list.nothingFound")} />}
      />
      <Pager nextCursor={subscriptions.data?.nextCursor} />
    </>
  );
}

function Filter({
  value,
  onChange,
}: {
  value: (typeof FILTERS)[number];
  onChange: (next: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const choices = Object.fromEntries(
    FILTERS.map((name) => [name, t(`subscriptions.filters.${name}`)]),
  );
  return (
    <div className="mb-4 grid max-w-xs gap-1">
      <Label htmlFor={id}>{t("subscriptions.show")}</Label>
      <Select
        items={choices}
        value={value}
        onValueChange={(next) => {
          onChange(String(next));
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(choices).map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** The customer with their plan, and on a narrow screen the day. */
function Customer({ row }: { row: CustomerSubscription }) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <>
      <Link
        className="inline-flex min-h-6 items-center font-medium text-primary underline-offset-4 hover:underline"
        to={`/customers/${row.customer.id}`}
      >
        <bdi>{row.customer.name}</bdi>
      </Link>
      <span className="block text-xs text-muted-foreground">
        <bdi>{row.plan.name}</bdi>
      </span>
      <span className="block text-xs text-muted-foreground md:hidden">
        {t("subscriptions.paidUntil", { date: format.date(row.paidUntil) })}
      </span>
    </>
  );
}

function useColumns(): Column<CustomerSubscription>[] {
  const { t } = useTranslation();
  const format = useFormat();
  const usedOf = useUsedOf();
  const [language] = useLanguage();
  return [
    {
      title: t("customers.name"),
      className: "whitespace-normal break-words",
      cell: (row) => <Customer row={row} />,
    },
    {
      title: t("subscriptions.stateLabel"),
      className: "whitespace-normal",
      cell: (row) => <PlanStateBadges subscription={row} />,
    },
    {
      title: t("subscriptions.paidUntilLabel"),
      className: "hidden md:table-cell",
      cell: ({ paidUntil }) => format.date(paidUntil),
    },
    {
      title: t("subscriptions.people"),
      className: "hidden lg:table-cell",
      cell: ({ usage, limits }) =>
        usedOf(usage.members, limits.members, format.number),
    },
    {
      title: t("subscriptions.storage"),
      className: "hidden lg:table-cell",
      cell: ({ usage, limits }) =>
        usedOf(usage.storageBytes, limits.storageBytes, (bytes) =>
          formatStorage(bytes, language),
        ),
    },
  ];
}
