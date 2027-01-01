import { Button } from "@newstarters/talk-ui/primitives/button";
import { CircleAlertIcon, PaperclipIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NamedLine } from "@/features/conversations";
import { useIsReadOnly } from "@/features/plan";
import {
  discardMessage,
  retryMessage,
  useUploadProgress,
} from "../data/outbox";
import type { OutboxItem } from "../domain/outbox";
import { Bubble } from "./bubble";
import { MessageMeta } from "./message-meta";
import { MessageText } from "./message-text";

/** A message that waits: to be sent, for its upload or for the virus check, or refused. */
export function PendingItem({ item }: { item: OutboxItem }) {
  const { t } = useTranslation();
  const isFailed = item.status === "failed";
  return (
    <li
      className="flex flex-col items-end gap-1 pt-1"
      data-status={item.status}
    >
      <div className="max-w-[min(85%,34rem)] min-w-0 opacity-90">
        <Bubble isOwn>
          {item.replyTo && (
            <p className="truncate rounded-lg border-s-4 border-current px-2 text-xs">
              <NamedLine name={item.replyTo.name} text={item.replyTo.text} />
            </p>
          )}
          {item.type === "LIKE" && (
            <p role="img" aria-label={t("messages.liked")} className="text-4xl">
              👍
            </p>
          )}
          {item.file && (
            <p className="flex items-center gap-2 text-sm">
              <PaperclipIcon aria-hidden className="size-4 shrink-0" />
              <bdi className="truncate">
                {item.type === "VOICE"
                  ? t("chats.preview.voice")
                  : item.file.name}
              </bdi>
            </p>
          )}
          {item.text !== undefined && <MessageText text={item.text} />}
          <State item={item} />
          <MessageMeta
            createdAt={item.createdAt}
            tick={isFailed ? undefined : "waiting"}
          />
        </Bubble>
      </div>
      {isFailed && <Failure item={item} />}
    </li>
  );
}

function State({ item }: { item: OutboxItem }) {
  const { t } = useTranslation();
  const progress = useUploadProgress(item.id);
  if (item.status === "checking")
    return (
      <p role="status" className="text-xs">
        {t("messages.checking")}
      </p>
    );
  if (item.status !== "uploading") return null;
  return (
    <div className="flex items-center gap-2 text-xs">
      <progress
        className="h-1.5 w-32 accent-current"
        max={100}
        value={progress === undefined ? undefined : Math.round(progress * 100)}
        aria-label={t("messages.uploading", { name: item.file?.name ?? "" })}
      />
      <button
        type="button"
        className="min-h-6 underline"
        onClick={() => {
          discardMessage(item.id);
        }}
      >
        {t("messages.cancel")}
      </button>
    </div>
  );
}

const REASONS = {
  FILE_REJECTED: "messages.fileRejected",
  FILE_TOO_LARGE: "errors.FILE_TOO_LARGE",
  FILE_TYPE_NOT_SUPPORTED: "errors.FILE_TYPE_NOT_SUPPORTED",
  PLAN_LIMIT_REACHED: "errors.PLAN_LIMIT_REACHED",
  CONVERSATION_READ_ONLY: "errors.CONVERSATION_READ_ONLY",
  SUBSCRIPTION_ENDED: "errors.SUBSCRIPTION_ENDED",
} as const;

function Failure({ item }: { item: OutboxItem }) {
  const { t } = useTranslation();
  const reason = REASONS[item.error as keyof typeof REASONS];
  const isReadOnly = useIsReadOnly();
  // A refused file whose content is gone can only be thrown away, and a read-only organization takes nothing.
  const canRetry = item.error !== "FILE_REJECTED" && !isReadOnly;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-destructive">
      <CircleAlertIcon aria-hidden className="size-4" />
      <span role="alert">{t(reason ?? "messages.failed")}</span>
      {canRetry && (
        <Button
          size="xs"
          variant="outline"
          onClick={() => {
            retryMessage(item.id);
          }}
        >
          {t("messages.retry")}
        </Button>
      )}
      <Button
        size="xs"
        variant="ghost"
        onClick={() => {
          discardMessage(item.id);
        }}
      >
        {t("messages.discard")}
      </Button>
    </div>
  );
}
