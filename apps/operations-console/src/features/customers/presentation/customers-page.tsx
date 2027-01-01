import { ButtonLink } from "@newstarters/talk-ui/components/button-link";
import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { SearchInput } from "@newstarters/talk-ui/components/search-input";
import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { ContactIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useListAddress } from "@/shared/ui/list-address";
import { type Customer, useCustomers } from "../data/customer-queries";
import { OwnerStatus } from "./owner-status";

/** `/customers`: who owns organizations. */
export function CustomersPage() {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const customers = useCustomers({
    search: value("search"),
    cursor: value("cursor"),
  });
  const columns = useColumns();
  return (
    <>
      <PageHeader
        title={t("menu.customers")}
        description={t("customers.description")}
        actions={
          <ButtonLink to="/customers/new">{t("customers.new")}</ButtonLink>
        }
      />
      <div className="mb-4">
        <SearchInput
          label={t("customers.search")}
          value={value("search") ?? ""}
          onSearch={(text) => {
            change("search", text);
          }}
        />
      </div>
      <DataTable
        label={t("menu.customers")}
        columns={columns}
        query={customers}
        rowKey={({ id }) => id}
        empty={<EmptyState icon={ContactIcon} title={t("list.nothingFound")} />}
      />
      <Pager nextCursor={customers.data?.nextCursor} />
    </>
  );
}

function useColumns(): Column<Customer>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("customers.name"),
      className: "whitespace-normal break-all",
      cell: ({ id, name, owner, deletedAt }) => (
        <>
          <Link
            className="inline-flex min-h-6 items-center font-medium text-primary underline-offset-4 hover:underline"
            to={`/customers/${id}`}
          >
            <bdi>{name}</bdi>
          </Link>
          {deletedAt !== undefined && (
            <span className="block">
              <StatusBadge tone="danger" label={t("deletion.deleted")} />
            </span>
          )}
          {owner && (
            <span className="block text-xs text-muted-foreground">
              <bdi>{owner.email}</bdi>
            </span>
          )}
        </>
      ),
    },
    {
      title: t("customers.owner"),
      className: "hidden md:table-cell",
      cell: ({ owner }) => owner && <OwnerStatus status={owner.status} />,
    },
    {
      title: t("menu.organizations"),
      className: "text-end tabular-nums",
      cell: ({ organizationCount, maxOrganizations }) =>
        t("customers.organizationsOf", {
          count: format.number(organizationCount),
          max: format.number(maxOrganizations),
        }),
    },
    {
      title: t("organizations.since"),
      className: "hidden lg:table-cell",
      cell: ({ createdAt }) => format.date(createdAt),
    },
  ];
}
