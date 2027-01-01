import { type Column, DataTable } from "@peyam/ui/components/data-table";
import { EmptyState } from "@peyam/ui/components/empty-state";
import { PageHeader } from "@peyam/ui/components/page-header";
import { Pager } from "@peyam/ui/components/pager";
import { useFormat } from "@peyam/ui/format/use-format";
import { Button } from "@peyam/ui/primitives/button";
import { ScrollTextIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type RecordingAccess, useAccesses } from "../data/recording-queries";
import { useListAddress } from "./list-address";
import { Chosen } from "./recording-filters";

/** `/recordings/accesses`: who played, downloaded or deleted which recording. Only for owners. */
export function RecordingAccessesPage() {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const recordingId = value("recordingId");
  const accesses = useAccesses({ recordingId, cursor: value("cursor") });
  const columns = useColumns((id) => {
    change("recordingId", id);
  });
  return (
    <>
      <PageHeader
        title={t("recordings.accesses")}
        description={t("recordings.accessText")}
      />
      {recordingId !== undefined && (
        <div className="mb-4">
          <Chosen
            label={t("recordings.onlyOne")}
            onRemove={() => {
              change("recordingId", undefined);
            }}
          />
        </div>
      )}
      <DataTable
        label={t("recordings.accesses")}
        columns={columns}
        query={accesses}
        rowKey={({ id }) => id}
        empty={
          <EmptyState
            icon={ScrollTextIcon}
            title={t("recordings.accessEmpty")}
          />
        }
      />
      <Pager nextCursor={accesses.data?.nextCursor} />
    </>
  );
}

function useColumns(
  onRecording: (recordingId: string) => void,
): Column<RecordingAccess>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("recordings.when"),
      className: "whitespace-normal",
      cell: ({ createdAt }) => format.dateTime(createdAt),
    },
    {
      title: t("recordings.who"),
      className: "whitespace-normal break-words",
      cell: ({ person }) => <bdi>{person.name}</bdi>,
    },
    {
      title: t("recordings.action"),
      cell: ({ action }) => t(`recordings.actionNames.${action}`),
    },
    {
      title: t("recordings.recording"),
      cell: ({ recordingId }) => {
        // A deleted recording has nothing but its ID.
        const short = recordingId.slice(0, 8);
        return (
          <Button
            variant="link"
            aria-label={t("recordings.onlyThis", { id: short })}
            onClick={() => {
              onRecording(recordingId);
            }}
          >
            <code dir="ltr" className="font-mono text-xs">
              {short}
            </code>
          </Button>
        );
      },
    },
  ];
}
