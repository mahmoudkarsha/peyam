import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  CheckIcon,
  PaperclipIcon,
  SendHorizontalIcon,
  ThumbsUpIcon,
} from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { EmojiButton } from "./emoji-button";
import type { useComposer } from "./use-composer";

interface RowProps {
  composer: ReturnType<typeof useComposer>;
  isEditing: boolean;
  onFiles: (files: Iterable<File>) => void;
  microphone: ReactNode;
}

/** The text field with its buttons. Enter sends, Shift and Enter make a new line, Escape gives up an edit or a reply. */
export function ComposerRow({
  composer,
  isEditing,
  onFiles,
  microphone,
}: RowProps) {
  const { t } = useTranslation();
  const { text, write, submit, like, input } = composer;
  return (
    <div className="flex items-end gap-0.5 p-1.5">
      <EmojiButton
        onPick={(emoji) => {
          write(text + emoji);
          input.current?.focus();
        }}
      />
      {!isEditing && <AttachButton onFiles={onFiles} />}
      <TextField composer={composer} onFiles={onFiles} />
      {text.trim() !== "" || isEditing ? (
        <Button
          size="icon"
          aria-label={t(isEditing ? "messages.save" : "messages.send")}
          onClick={submit}
        >
          {isEditing ? (
            <CheckIcon aria-hidden />
          ) : (
            <SendHorizontalIcon aria-hidden className="rtl:rotate-180" />
          )}
        </Button>
      ) : (
        <>
          {microphone}
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("messages.like")}
            onClick={like}
          >
            <ThumbsUpIcon aria-hidden />
          </Button>
        </>
      )}
    </div>
  );
}

function AttachButton({
  onFiles,
}: {
  onFiles: (files: Iterable<File>) => void;
}) {
  const { t } = useTranslation();
  const picker = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("messages.attach")}
        onClick={() => picker.current?.click()}
      >
        <PaperclipIcon aria-hidden />
      </Button>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        data-testid="attach"
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
    </>
  );
}

function TextField({
  composer,
  onFiles,
}: {
  composer: ReturnType<typeof useComposer>;
  onFiles: (files: Iterable<File>) => void;
}) {
  const { t } = useTranslation();
  const { text, write, submit, cancel, input } = composer;
  return (
    <textarea
      ref={input}
      rows={1}
      dir="auto"
      value={text}
      maxLength={10_000}
      aria-label={t("messages.write")}
      placeholder={t("messages.write")}
      className="field-sizing-content max-h-44 min-h-9 min-w-0 flex-1 resize-none self-center bg-transparent px-1.5 py-2 text-base outline-none placeholder:text-muted-foreground md:text-sm"
      onChange={(event) => {
        write(event.target.value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") cancel();
        if (event.key !== "Enter" || event.shiftKey) return;
        if (event.nativeEvent.isComposing) return;
        event.preventDefault();
        submit();
      }}
      onPaste={(event) => {
        if (event.clipboardData.files.length === 0) return;
        event.preventDefault();
        onFiles(event.clipboardData.files);
      }}
    />
  );
}
