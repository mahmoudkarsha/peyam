import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { ScrollTextIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  type Recording,
  type RecordingAccess,
  useAccesses,
  useRecordingsById,
} from "../data/recording-queries";
import { namesOf } from "../domain/recording";
import { useListAddress } from "./list-address";
import { Chosen } from "./recording-filters";

/** `/recordings/accesses`: who played, downloaded or deleted which recording. Only for owners. */
export function RecordingAccessesPage() {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const recordingId = value("recordingId");
  const accesses = useAccesses({ recordingId, cursor: value("cursor") });
  const recordings = useRecordingsById(
    (accesses.data?.items ?? []).map((access) => access.recordingId),
  );
  const columns = useColumns(recordings, (id) => {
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
  recordings: ReadonlyMap<string, Recording>,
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
      className: "whitespace-normal break-words",
      cell: ({ recordingId }) => (
        <WhichRecording
          recordingId={recordingId}
          recording={recordings.get(recordingId)}
          onChoose={onRecording}
        />
      ),
    },
  ];
}

/** The conversation and the time of the call. A deleted recording has nothing but its ID. */
function WhichRecording({
  recordingId,
  recording,
  onChoose,
}: {
  recordingId: string;
  recording: Recording | undefined;
  onChoose: (recordingId: string) => void;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const short = recordingId.slice(0, 8);
  const name = recording
    ? `${namesOf(recording).join(", ")} · ${format.dateTime(recording.startedAt)}`
    : undefined;
  return (
    <>
      {name !== undefined && <bdi className="block break-words">{name}</bdi>}
      <Button
        variant="link"
        aria-label={t("recordings.onlyThis", { id: name ?? short })}
        onClick={() => {
          onChoose(recordingId);
        }}
      >
        <code dir="ltr" className="font-mono text-xs">
          {short}
        </code>
      </Button>
    </>
  );
}
