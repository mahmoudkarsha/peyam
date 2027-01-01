import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { Notice } from "@newstarters/talk-ui/components/notice";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { StatTile } from "@newstarters/talk-ui/components/stat-tile";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { TriangleAlertIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { listOf } from "@/shared/ui/list-of";
import { type QueueStats, useOverview } from "../data/overview-queries";

/** `/`: the platform in numbers. */
export function OverviewPage() {
  const { t } = useTranslation();
  const overview = useOverview();
  return (
    <>
      <PageHeader
        title={t("overview.title")}
        description={t("overview.description")}
      />
      {overview.isError ? (
        <LoadError
          error={overview.error}
          onRetry={() => void overview.refetch()}
        />
      ) : (
        <Numbers overview={overview} />
      )}
    </>
  );
}

function Numbers({ overview }: { overview: ReturnType<typeof useOverview> }) {
  const { t } = useTranslation();
  const { data } = overview;
  const columns = useQueueColumns();
  return (
    <div className="grid gap-6">
      {data?.redis === "DOWN" && (
        <Notice icon={TriangleAlertIcon} tone="danger">
          {t("overview.redisDown")}
        </Notice>
      )}
      <Totals data={data} />
      <section className="grid gap-2">
        <h2 className="font-medium">{t("overview.queues")}</h2>
        <DataTable
          label={t("overview.queues")}
          columns={columns}
          query={listOf(overview, ({ queues }) => queues)}
          rowKey={({ name }) => name}
          empty={<EmptyState title={t("overview.noQueues")} />}
        />
      </section>
    </div>
  );
}

function Totals({ data }: Pick<ReturnType<typeof useOverview>, "data">) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile
        label={t("menu.organizations")}
        value={format.number(data?.organizations ?? 0)}
        isLoading={data === undefined}
      />
      <StatTile
        label={t("menu.users")}
        value={format.number(data?.users ?? 0)}
        isLoading={data === undefined}
      />
      <StatTile
        label={t("overview.online")}
        value={
          data?.onlineUsers === undefined
            ? "–"
            : format.number(data.onlineUsers)
        }
        isLoading={data === undefined}
      />
      <StatTile
        label={t("overview.messages")}
        value={format.number(data?.messageCountLastDay ?? 0)}
        isLoading={data === undefined}
      />
    </div>
  );
}

function useQueueColumns(): Column<QueueStats>[] {
  const { t } = useTranslation();
  const format = useFormat();
  const count = (title: string, key: "waiting" | "active" | "delayed") => ({
    title,
    className: "hidden text-end tabular-nums sm:table-cell",
    cell: (queue: QueueStats) => format.number(queue[key]),
  });
  return [
    {
      title: t("overview.queue"),
      className: "whitespace-normal break-all",
      cell: ({ name }) => <bdi>{name}</bdi>,
    },
    count(t("overview.waiting"), "waiting"),
    count(t("overview.active"), "active"),
    count(t("overview.delayed"), "delayed"),
    {
      title: t("overview.failed"),
      className: "text-end tabular-nums",
      cell: ({ name, failed }) =>
        failed === 0 ? (
          format.number(0)
        ) : (
          <Link
            className="inline-flex min-h-6 items-center font-medium text-destructive underline"
            to={`/jobs?queue=${encodeURIComponent(name)}`}
          >
            {format.number(failed)}
          </Link>
        ),
    },
  ];
}
