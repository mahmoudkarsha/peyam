import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { PhoneIcon, VideoIcon } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { clock } from "@/features/calls";
import {
  type Recording,
  type RecordingStatus,
  useRecordings,
} from "../data/recording-queries";
import { namesOf, TONES } from "../domain/recording";
import { type ListAddress, useListAddress } from "./list-address";
import { RecordingFilters } from "./recording-filters";
import { RecordingRowActions } from "./recording-row-actions";

const FILTERS = ["from", "to", "status", "userId", "conversationId"] as const;

/** `/recordings`: the recorded calls. Only for owners (ADR 0006). */
export function RecordingsPage() {
  const { t } = useTranslation();
  const address = useListAddress();
  const { value } = address;
  const recordings = useRecordings({
    from: value("from"),
    to: value("to"),
    status: toStatus(value("status")),
    userId: value("userId"),
    conversationId: value("conversationId"),
    cursor: value("cursor"),
  });
  const columns = useColumns(address);
  return (
    <>
      <PageHeader
        title={t("recordings.title")}
        description={t("recordings.description")}
      />
      <RecordingFilters address={address} />
      <DataTable
        label={t("recordings.title")}
        columns={columns}
        query={recordings}
        rowKey={({ id }) => id}
        empty={<NoRecordings address={address} />}
      />
      <Pager nextCursor={recordings.data?.nextCursor} />
    </>
  );
}

/** An address can be typed: what is no state shows them all. */
function toStatus(text: string | undefined): RecordingStatus | undefined {
  return text !== undefined && Object.hasOwn(TONES, text)
    ? (text as RecordingStatus)
    : undefined;
}

function NoRecordings({ address }: { address: ListAddress }) {
  const { t } = useTranslation();
  const isFiltered = FILTERS.some((name) => address.value(name) !== undefined);
  if (!isFiltered)
    return (
      <EmptyState
        icon={VideoIcon}
        title={t("recordings.empty")}
        description={t("recordings.emptyText")}
      />
    );
  return (
    <EmptyState
      icon={VideoIcon}
      title={t("list.nothingFound")}
      action={
        <Button variant="outline" onClick={address.clear}>
          {t("list.clearFilters")}
        </Button>
      }
    />
  );
}

/** How long and how large. */
function useSizeColumns(): Column<Recording>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("recordings.duration"),
      className: "hidden sm:table-cell tabular-nums",
      cell: ({ durationSeconds }) =>
        durationSeconds === undefined ? null : clock(durationSeconds),
    },
    {
      title: t("recordings.size"),
      className: "hidden lg:table-cell tabular-nums",
      cell: ({ sizeBytes }) =>
        sizeBytes === undefined ? null : format.bytes(sizeBytes),
    },
  ];
}

function useColumns(address: ListAddress): Column<Recording>[] {
  const { t } = useTranslation();
  const format = useFormat();
  const sizes = useSizeColumns();
  return [
    {
      title: t("recordings.date"),
      className: "whitespace-normal",
      cell: ({ startedAt }) => format.dateTime(startedAt),
    },
    {
      title: t("recordings.conversation"),
      className: "whitespace-normal break-words",
      cell: (recording) => <Conversation recording={recording} />,
    },
    {
      title: t("recordings.participants"),
      className: "hidden lg:table-cell whitespace-normal break-words",
      cell: ({ participants }) => (
        <Names names={participants.map(({ name }) => name)} />
      ),
    },
    ...sizes,
    {
      title: t("recordings.status"),
      className: "hidden sm:table-cell",
      cell: (recording) => <State recording={recording} />,
    },
    {
      title: t("recordings.actions"),
      className: "text-end",
      cell: (recording) => (
        <RecordingRowActions
          recording={recording}
          onSameConversation={() => {
            address.change("conversationId", recording.conversationId);
          }}
        />
      ),
    },
  ];
}

/** Whose call it was. On a phone also its state and length, whose columns have no room there. */
function Conversation({ recording }: { recording: Recording }) {
  const { durationSeconds } = recording;
  return (
    <>
      <span className="flex items-start gap-2">
        <Kind video={recording.video} />
        <span>
          <Names names={namesOf(recording)} />
        </span>
      </span>
      <div className="mt-1 grid gap-1 sm:hidden">
        <State recording={recording} />
        {durationSeconds !== undefined && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {clock(durationSeconds)}
          </span>
        )}
      </div>
    </>
  );
}

/** Whether the call was by voice or with video. */
function Kind({ video }: { video: boolean }) {
  const { t } = useTranslation();
  const Icon = video ? VideoIcon : PhoneIcon;
  return (
    <span className="mt-0.5 shrink-0 text-muted-foreground">
      <Icon aria-hidden className="size-4" />
      <span className="sr-only">
        {t(video ? "calls.video" : "calls.voice")}
      </span>
    </span>
  );
}

/** Each name in its own direction. */
function Names({ names }: { names: readonly string[] }) {
  return names.map((name, index) => (
    <Fragment key={`${index}/${name}`}>
      {index > 0 && ", "}
      <bdi>{name}</bdi>
    </Fragment>
  ));
}

/** The state, and until when a ready one is kept. */
function State({ recording }: { recording: Recording }) {
  const { t } = useTranslation();
  const format = useFormat();
  const { status, expiresAt } = recording;
  return (
    <div className="grid justify-items-start gap-1">
      <StatusBadge
        tone={TONES[status]}
        label={t(`recordings.statuses.${status}`)}
      />
      {expiresAt !== undefined && (
        <span className="text-xs text-muted-foreground">
          {t("recordings.expires", { date: format.date(expiresAt) })}
        </span>
      )}
    </div>
  );
}
