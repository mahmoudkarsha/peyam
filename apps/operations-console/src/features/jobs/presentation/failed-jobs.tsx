import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useTranslation } from "react-i18next";
import { useListAddress } from "@/shared/ui/list-address";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";
import { type FailedJob, useFailedJobs, useRetry } from "../data/job-queries";

/** The failed jobs of one queue. */
export function FailedJobs({ queue }: { queue: string }) {
  const { t } = useTranslation();
  const { value } = useListAddress();
  const jobs = useFailedJobs(queue, value("cursor"));
  const columns = useColumns();
  return (
    <>
      <DataTable
        label={t("menu.jobs")}
        columns={columns}
        query={jobs}
        rowKey={({ id }) => id}
        empty={<EmptyState title={t("jobs.none")} />}
      />
      <Pager nextCursor={jobs.data?.nextCursor} />
    </>
  );
}

function useColumns(): Column<FailedJob>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("jobs.work"),
      className: "whitespace-normal break-all",
      cell: ({ name, errorCode }) => (
        <>
          <bdi className="font-medium">{name}</bdi>
          {errorCode !== undefined && (
            <span className="block text-xs text-muted-foreground">
              <bdi>{errorCode}</bdi>
            </span>
          )}
        </>
      ),
    },
    {
      title: t("jobs.attempts"),
      className: "hidden text-end tabular-nums md:table-cell",
      cell: ({ attemptsMade }) => format.number(attemptsMade),
    },
    {
      title: t("jobs.failedAt"),
      className: "hidden sm:table-cell",
      cell: ({ finishedAt, createdAt }) =>
        format.dateTime(finishedAt ?? createdAt),
    },
    {
      title: t("users.actions"),
      className: "text-end",
      cell: (job) => <Retry {...job} />,
    },
  ];
}

function Retry({ id: jobId, queue, name }: FailedJob) {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const retry = useRetry();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm">
          {t("jobs.retry")}
          <span className="sr-only">
            {" "}
            {name} {jobId}
          </span>
        </Button>
      }
      title={t("jobs.retryTitle")}
      description={t("jobs.retryText")}
      destructive={false}
      confirmLabel={t("jobs.retry")}
      onConfirm={() =>
        attempt(
          retry.mutateAsync({ jobId, params: { queue } }),
          t("jobs.retried"),
        )
      }
    />
  );
}
