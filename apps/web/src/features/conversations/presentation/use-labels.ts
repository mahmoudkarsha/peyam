import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import type { Conversation, Message, Presence } from "../data/types";
import { durationParts } from "../domain/duration";
import { previewOf } from "../domain/preview";
import { titleOf } from "../domain/conversation";
import { ageOf } from "../domain/age";

/** The name of a conversation, also when it has none. */
export function useTitle() {
  const { t } = useTranslation();
  return useCallback(
    (conversation: Conversation) =>
      titleOf(conversation) ||
      t(
        conversation.type === "DIRECT" ? "chats.unknownUser" : "chats.untitled",
      ),
    [t],
  );
}

/** "3 minutes 20 seconds". */
export function useDuration() {
  const { t } = useTranslation();
  return useCallback(
    (seconds: number) =>
      durationParts(seconds)
        .map(([unit, count]) => t(`chats.units.${unit}`, { count }))
        .join(" "),
    [t],
  );
}

/** What a `CALL` message says. It never leads to a recording. */
export function useCallLabel() {
  const { t } = useTranslation();
  const duration = useDuration();
  return useCallback(
    (call: NonNullable<Message["call"]>, isOwn: boolean) => {
      const kind = call.video ? "Video" : "Voice";
      if (call.outcome === "MISSED")
        return t(`chats.call.${isOwn ? "noAnswer" : "missed"}${kind}`);
      return `${t(`chats.call.done${kind}`)} · ${duration(call.durationSeconds)}`;
    },
    [t, duration],
  );
}

/** A message in one line, for the list and for quotes. */
export function usePreviewText() {
  const { t } = useTranslation();
  const callLabel = useCallLabel();
  return useCallback(
    (message: Message, me: string) => {
      const preview = previewOf(message);
      if (preview.kind === "text") return preview.text;
      if (preview.kind === "file")
        return `📎 ${preview.name || t("chats.preview.file")}`;
      if (preview.kind === "call")
        return `📞 ${callLabel(preview.call, message.sender.userId === me)}`;
      if (preview.kind === "like") return "👍";
      return t(`chats.preview.${preview.kind}`);
    },
    [t, callLabel],
  );
}

/** The time in the list: of today the time, of the six days before the weekday, else the day. */
export function useListTime() {
  const format = useFormat();
  return useCallback(
    (moment: string) => {
      const age = ageOf(new Date(moment), new Date());
      if (age === "today") return format.time(moment);
      return age === "thisWeek"
        ? format.weekday(moment)
        : format.date(moment, "short");
    },
    [format],
  );
}

/** "Online", or when somebody was last there. */
export function usePresenceLabel() {
  const { t } = useTranslation();
  const format = useFormat();
  return useCallback(
    (presence: Pick<Presence, "online" | "lastSeenAt"> | undefined) => {
      if (presence?.online) return t("chats.online");
      if (presence?.lastSeenAt === undefined) return t("chats.offline");
      return t("chats.lastSeen", {
        time: format.relative(presence.lastSeenAt),
      });
    },
    [t, format],
  );
}
