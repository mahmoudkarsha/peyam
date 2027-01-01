import { VoiceRecorder } from "@/features/voice-notes";
import type { Message } from "../data/types";
import type { OutboxItem } from "../domain/outbox";
import { ComposerContext } from "./composer-context";
import { ComposerRow } from "./composer-row";
import { useComposer } from "./use-composer";

/** Where a message is written: text, emojis, files and voice; and the edit of an own one. */
export function Composer({
  conversationId,
  replyTo,
  editing,
  onDone,
  onFiles,
}: {
  conversationId: string;
  replyTo: OutboxItem["replyTo"];
  editing: Message | undefined;
  onDone: () => void;
  onFiles: (files: Iterable<File>, as?: "VOICE") => void;
}) {
  const composer = useComposer({ conversationId, replyTo, editing, onDone });
  return (
    <div className="shrink-0 bg-chat px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:px-4">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-3xl border bg-card focus-within:ring-3 focus-within:ring-ring/20">
        <ComposerContext
          editing={editing}
          replyTo={replyTo}
          onCancel={composer.cancel}
        />
        <VoiceRecorder
          onSend={(file) => {
            onFiles([file], "VOICE");
            onDone();
          }}
        >
          {(microphone) => (
            <ComposerRow
              composer={composer}
              isEditing={editing !== undefined}
              onFiles={onFiles}
              microphone={microphone}
            />
          )}
        </VoiceRecorder>
      </div>
    </div>
  );
}
