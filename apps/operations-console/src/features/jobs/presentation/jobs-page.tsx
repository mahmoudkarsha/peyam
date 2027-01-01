import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { CircleCheckIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useListAddress } from "@/shared/ui/list-address";
import { Loaded } from "@/shared/ui/loaded";
import { type JobQueue, useQueues } from "../data/job-queries";
import { FailedJobs } from "./failed-jobs";

/** `/jobs`: the background work that failed, by queue, and trying it again. */
export function JobsPage() {
  const { t } = useTranslation();
  const queues = useQueues();
  return (
    <>
      <PageHeader title={t("menu.jobs")} description={t("jobs.description")} />
      <Loaded query={queues}>{({ items }) => <Queues queues={items} />}</Loaded>
    </>
  );
}

function Queues({ queues }: { queues: JobQueue[] }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { value, change } = useListAddress();
  const chosen = value("queue") ?? queues[0]?.name;
  if (chosen === undefined) {
    return <EmptyState icon={CircleCheckIcon} title={t("jobs.none")} />;
  }
  return (
    <div className="grid gap-4">
      <div
        role="group"
        aria-label={t("overview.queue")}
        className="flex flex-wrap gap-2"
      >
        {queues.map(({ name, failedJobs }) => (
          <Button
            key={name}
            variant={name === chosen ? "default" : "outline"}
            aria-pressed={name === chosen}
            className="h-auto min-h-8 whitespace-normal break-all"
            onClick={() => {
              change("queue", name);
            }}
          >
            <bdi>{name}</bdi> ({format.number(failedJobs)})
          </Button>
        ))}
      </div>
      <FailedJobs queue={chosen} />
    </div>
  );
}
