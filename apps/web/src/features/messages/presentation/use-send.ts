import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useSettings } from "../data/message-actions";
import { enqueue } from "../data/outbox";
import { typeForFile, type OutboxItem } from "../domain/outbox";

/** More than this at once is a mistake of the hand. */
const MOST_AT_ONCE = 10;

/** Puts files into the queue of what is sent, each as its own message. */
export function useSendFiles(
  conversationId: string,
  replyTo: OutboxItem["replyTo"],
  onSent: () => void,
) {
  const { t } = useTranslation();
  const format = useFormat();
  const settings = useSettings();
  const largest = settings.data?.maxUploadSizeBytes;
  return useCallback(
    (files: Iterable<File>, as?: "VOICE") => {
      for (const file of [...files].slice(0, MOST_AT_ONCE)) {
        if (largest !== undefined && file.size > largest) {
          toast.error(t("messages.tooLarge", { size: format.bytes(largest) }));
          continue;
        }
        const contentType = file.type || "application/octet-stream";
        enqueue({
          conversationId,
          type: as ?? typeForFile(contentType),
          ...(replyTo ? { replyTo } : {}),
          file: {
            name: file.name,
            contentType,
            sizeBytes: file.size,
            blob: file,
          },
        });
        onSent();
      }
    },
    [conversationId, replyTo, onSent, largest, t, format],
  );
}
