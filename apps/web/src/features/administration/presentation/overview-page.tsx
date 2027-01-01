import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { StatTile } from "@newstarters/talk-ui/components/stat-tile";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useTranslation } from "react-i18next";
import { useUser } from "@/features/authentication";
import {
  type OrganizationOverview,
  useOverview,
} from "../data/organization-data-queries";
import { storagePercent } from "../domain/storage";

/** `/administration`: the organization in numbers. */
export function OverviewPage() {
  const { t } = useTranslation();
  const { data: user } = useUser();
  const overview = useOverview();
  return (
    <>
      <PageHeader
        title={user?.activeOrganization?.name ?? t("administration.title")}
        description={t("administration.overviewText")}
      />
      {overview.isError ? (
        <LoadError
          error={overview.error}
          onRetry={() => void overview.refetch()}
        />
      ) : (
        <Numbers numbers={overview.data} />
      )}
    </>
  );
}

function Numbers({ numbers }: { numbers: OrganizationOverview | undefined }) {
  const { t } = useTranslation();
  const format = useFormat();
  const count = (value: number | undefined) => format.number(value ?? 0);
  const isLoading = numbers === undefined;
  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label={t("administration.membersTitle")}
          value={count(numbers?.memberCount)}
          isLoading={isLoading}
        />
        <StatTile
          label={t("administration.online")}
          value={count(numbers?.onlineMemberCount)}
          isLoading={isLoading}
        />
        <StatTile
          label={t("administration.conversations")}
          value={count(numbers?.conversationCount)}
          isLoading={isLoading}
        />
        <StatTile
          label={t("administration.messagesDay")}
          value={count(numbers?.messageCountLastDay)}
          isLoading={isLoading}
        />
      </div>
      {numbers && <Storage storage={numbers.storage} />}
    </div>
  );
}

function Storage({ storage }: { storage: OrganizationOverview["storage"] }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { usedBytes, limitBytes, level } = storage;
  const percent = storagePercent(usedBytes, limitBytes);
  const used =
    limitBytes === undefined
      ? format.bytes(usedBytes)
      : t("administration.usedOf", {
          used: format.bytes(usedBytes),
          limit: format.bytes(limitBytes),
        });
  return (
    <section className="rounded-lg border bg-card p-4">
      <h2 className="text-sm text-muted-foreground">
        {t("administration.storage")}
      </h2>
      <p className="mt-1 text-lg font-semibold">{used}</p>
      {percent !== undefined && (
        <meter
          aria-label={t("administration.storage")}
          className="mt-2 h-2 w-full"
          min={0}
          max={100}
          high={80}
          value={percent}
        />
      )}
      {level !== "NORMAL" && (
        <p className="mt-2 text-sm text-destructive">
          {t(
            level === "FULL"
              ? "administration.storageFull"
              : "administration.storageNearlyFull",
          )}
        </p>
      )}
    </section>
  );
}
