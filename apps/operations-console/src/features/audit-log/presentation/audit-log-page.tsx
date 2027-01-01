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
import { useListAddress } from "@/shared/ui/list-address";
import {
  type PlatformAuditLogEntry,
  useAuditLog,
} from "../data/audit-log-queries";

/** `/audit-log`: who changed what on the platform. */
export function AuditLogPage() {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const log = useAuditLog({
    action: value("action"),
    cursor: value("cursor"),
  });
  const columns = useColumns();
  return (
    <>
      <PageHeader
        title={t("menu.auditLog")}
        description={t("auditLog.description")}
      />
      <div className="mb-4">
        <SearchInput
          label={t("auditLog.filter")}
          value={value("action") ?? ""}
          onSearch={(text) => {
            change("action", text);
          }}
        />
      </div>
      <DataTable
        label={t("menu.auditLog")}
        columns={columns}
        query={log}
        rowKey={({ id }) => id}
        empty={
          <EmptyState icon={ScrollTextIcon} title={t("list.nothingFound")} />
        }
      />
      <Pager nextCursor={log.data?.nextCursor} />
    </>
  );
}

function useColumns(): Column<PlatformAuditLogEntry>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("auditLog.what"),
      className: "whitespace-normal break-all",
      cell: ({ action, targetType }) => (
        <>
          <bdi className="font-medium">{action}</bdi>
          {targetType !== undefined && (
            <span className="block text-xs text-muted-foreground">
              <bdi>{targetType}</bdi>
            </span>
          )}
        </>
      ),
    },
    {
      title: t("auditLog.who"),
      className: "whitespace-normal break-all",
      cell: ({ actorEmail, actorType }) => (
        <bdi>
          {actorEmail ??
            t(actorType === "SYSTEM" ? "auditLog.system" : "auditLog.somebody")}
        </bdi>
      ),
    },
    {
      title: t("auditLog.when"),
      className: "hidden sm:table-cell",
      cell: ({ createdAt }) => format.dateTime(createdAt),
    },
    {
      title: t("auditLog.from"),
      className: "hidden lg:table-cell",
      cell: ({ ip }) => <bdi dir="ltr">{ip}</bdi>,
    },
  ];
}
