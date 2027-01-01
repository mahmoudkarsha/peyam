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
import { BuildingIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useListAddress } from "@/shared/ui/list-address";
import {
  type CustomerOrganizationSummary,
  useOrganizations,
} from "../data/organization-queries";

/** `/organizations`: every organization of every customer. */
export function OrganizationsPage() {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const organizations = useOrganizations({
    search: value("search"),
    cursor: value("cursor"),
  });
  const columns = useColumns();
  return (
    <>
      <PageHeader
        title={t("menu.organizations")}
        description={t("organizations.description")}
      />
      <div className="mb-4">
        <SearchInput
          label={t("organizations.search")}
          value={value("search") ?? ""}
          onSearch={(text) => {
            change("search", text);
          }}
        />
      </div>
      <DataTable
        label={t("menu.organizations")}
        columns={columns}
        query={organizations}
        rowKey={({ id }) => id}
        empty={
          <EmptyState icon={BuildingIcon} title={t("list.nothingFound")} />
        }
      />
      <Pager nextCursor={organizations.data?.nextCursor} />
    </>
  );
}

function useColumns(): Column<CustomerOrganizationSummary>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("organizations.name"),
      className: "whitespace-normal break-words",
      cell: ({ id, name, slug }) => (
        <>
          <Link
            className="inline-flex min-h-6 items-center font-medium text-primary underline-offset-4 hover:underline"
            to={`/organizations/${id}`}
          >
            <bdi>{name}</bdi>
          </Link>
          <span className="block text-xs text-muted-foreground">
            <bdi>{slug}</bdi>
          </span>
        </>
      ),
    },
    {
      title: t("organizations.members"),
      className: "text-end tabular-nums",
      cell: ({ members }) => format.number(members),
    },
    {
      title: t("organizations.state"),
      cell: ({ suspendedAt }) => (
        <StatusBadge
          tone={suspendedAt === undefined ? "success" : "danger"}
          label={t(
            suspendedAt === undefined
              ? "organizations.open"
              : "organizations.isSuspended",
          )}
        />
      ),
    },
    {
      title: t("organizations.since"),
      className: "hidden md:table-cell",
      cell: ({ createdAt }) => format.date(createdAt),
    },
  ];
}
