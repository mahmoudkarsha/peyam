import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { Label } from "@newstarters/talk-ui/primitives/label";
import { Skeleton } from "@newstarters/talk-ui/primitives/skeleton";
import { Switch } from "@newstarters/talk-ui/primitives/switch";
import { PhoneIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { ReadOnlyHint, useIsReadOnly } from "@/features/plan";
import { useCallHistory } from "../data/call-queries";
import { useMe } from "../data/use-call";
import { OngoingCalls } from "./ongoing-calls";
import { PastCallRow } from "./past-call-row";

/** `/calls`: what goes on now, and the calls that are over. */
export function CallsPage() {
  const { t } = useTranslation();
  const isReadOnly = useIsReadOnly();
  return (
    <>
      <PageHeader
        title={t("calls.title")}
        description={t("calls.description")}
      />
      {isReadOnly && <ReadOnlyHint className="mb-4 text-sm" />}
      <OngoingCalls />
      <PastCalls />
    </>
  );
}

function PastCalls() {
  const { t } = useTranslation();
  const [address, setAddress] = useSearchParams();
  const onlyMissed = address.get("missed") === "true";
  return (
    <section aria-labelledby="past-calls">
      <h2 id="past-calls" className="font-medium tracking-tight">
        {t("calls.past")}
      </h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {t("calls.pastText")}
      </p>
      <div className="mb-2 flex min-h-11 items-center gap-2">
        <Switch
          id="only-missed"
          checked={onlyMissed}
          onCheckedChange={(isOn) => {
            setAddress(isOn ? { missed: "true" } : {}, { replace: true });
          }}
        />
        <Label htmlFor="only-missed">{t("calls.onlyMissed")}</Label>
      </div>
      <PastCallList onlyMissed={onlyMissed} />
    </section>
  );
}

function Loading() {
  return (
    <div aria-busy className="grid gap-2">
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
    </div>
  );
}

function PastCallList({ onlyMissed }: { onlyMissed: boolean }) {
  const { t } = useTranslation();
  const me = useMe();
  const history = useCallHistory(
    me?.userId ?? "",
    t("calls.unknown"),
    onlyMissed,
  );
  if (history.isError && history.data === undefined)
    return (
      <LoadError error={history.error} onRetry={() => void history.refetch()} />
    );
  const calls = history.data;
  return (
    <>
      <p role="status" className="sr-only">
        {calls && t("list.rows", { count: calls.length })}
      </p>
      {!calls && <Loading />}
      {calls?.length === 0 &&
        (onlyMissed ? (
          <EmptyState icon={PhoneIcon} title={t("calls.noneMissed")} />
        ) : (
          <EmptyState
            icon={PhoneIcon}
            title={t("calls.empty")}
            description={t("calls.emptyText")}
          />
        ))}
      {calls && calls.length > 0 && (
        <ul className="divide-y">
          {calls.map((call) => (
            <PastCallRow key={call.id} call={call} />
          ))}
        </ul>
      )}
      {history.hasNextPage && (
        <Button
          variant="ghost"
          disabled={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          {t("groups.showMore")}
        </Button>
      )}
    </>
  );
}
