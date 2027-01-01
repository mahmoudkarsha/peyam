import { useFormat } from "@peyam/ui/format/use-format";
import { Badge } from "@peyam/ui/primitives/badge";
import { PhoneIcon, PhoneMissedIcon, VideoIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCallLabel } from "@/features/conversations";
import type { Message, MessageCall } from "../data/types";

function CallIcon({ call }: { call: MessageCall }) {
  if (call.outcome === "MISSED")
    return (
      <PhoneMissedIcon aria-hidden className="size-3.5 text-destructive" />
    );
  const Icon = call.video ? VideoIcon : PhoneIcon;
  return <Icon aria-hidden className="size-3.5" />;
}

/** A call in the history, in the middle. The button to call comes with the calls. */
export function CallLine({
  message,
  isOwn,
}: {
  message: Message;
  isOwn: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const label = useCallLabel();
  const { call } = message;
  if (!call) return null;
  return (
    <p className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-2 rounded-full border bg-background px-3 py-1.5 text-xs font-medium">
      <CallIcon call={call} />
      <span>{label(call, isOwn)}</span>
      {call.recorded && (
        <Badge variant="outline">{t("chats.call.recorded")}</Badge>
      )}
      <time dateTime={message.createdAt} className="text-muted-foreground">
        {format.time(message.createdAt)}
      </time>
    </p>
  );
}
