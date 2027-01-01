import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { SearchInput } from "@newstarters/talk-ui/components/search-input";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { ScrollTextIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  type AuditLogEntry,
  useAuditLog,
} from "../data/organization-data-queries";
import { useListAddress } from "./list-address";

/** `/administration/audit-log`: who changed what in the organization. */
export function AuditLogPage() {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const entries = useAuditLog({
    action: value("action"),
    cursor: value("cursor"),
  });
  const columns = useColumns();
  return (
    <>
      <PageHeader
        title={t("administration.auditTitle")}
        description={t("administration.auditText")}
      />
      <div className="mb-4">
        <SearchInput
          label={t("administration.auditFilter")}
          value={value("action") ?? ""}
          onSearch={(text) => {
            change("action", text);
          }}
        />
      </div>
      <DataTable
        label={t("administration.auditTitle")}
        columns={columns}
        query={entries}
        rowKey={({ id }) => id}
        empty={
          <EmptyState icon={ScrollTextIcon} title={t("list.nothingFound")} />
        }
      />
      <Pager nextCursor={entries.data?.nextCursor} />
    </>
  );
}

function useColumns(): Column<AuditLogEntry>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("administration.when"),
      className: "whitespace-normal",
      cell: ({ createdAt }) => format.dateTime(createdAt),
    },
    {
      title: t("administration.who"),
      className: "whitespace-normal break-all",
      cell: ({ actorEmail, actorType }) => {
        if (actorType === "SYSTEM") return t("administration.system");
        if (actorType === "PLATFORM") return t("administration.platform");
        return <bdi>{actorEmail ?? t("administration.unknownActor")}</bdi>;
      },
    },
    {
      title: t("administration.what"),
      className: "whitespace-normal break-all",
      cell: ({ action }) => (
        <code dir="ltr" className="font-mono text-xs">
          {action}
        </code>
      ),
    },
    {
      title: t("administration.from"),
      className: "hidden md:table-cell",
      cell: ({ ip }) => (ip === undefined ? null : <bdi>{ip}</bdi>),
    },
  ];
}
