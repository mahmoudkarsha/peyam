import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";
import type { Message } from "../data/types";
import { loadDraft, saveDraft } from "../data/drafts";
import { useEditMessage } from "../data/message-actions";
import { enqueue } from "../data/outbox";
import type { OutboxItem } from "../domain/outbox";
import { playSound } from "./sounds";
import { useTypingSignal } from "./use-typing-signal";

interface Composing {
  conversationId: string;
  replyTo: OutboxItem["replyTo"];
  editing: Message | undefined;
  /** The reply or the edit is done or given up. */
  onDone: () => void;
}

function sendText(
  conversationId: string,
  text: string,
  replyTo: OutboxItem["replyTo"],
): void {
  enqueue({
    conversationId,
    type: "TEXT",
    text,
    ...(replyTo ? { replyTo } : {}),
  });
  playSound("sent");
}

function useSaveEdit() {
  const { t } = useTranslation();
  const edit = useEditMessage();
  return (message: Message, text: string, onSaved: () => void) => {
    edit.mutate(
      { id: message.id, text },
      {
        onSuccess: onSaved,
        onError: (error) => toast.error(errorText(t, error)),
      },
    );
  };
}

/** What is written and not sent, kept also over a reload. */
function useDraft(conversationId: string) {
  const [draft, setDraft] = useState("");
  useEffect(() => {
    void loadDraft(conversationId).then((kept) => {
      if (kept !== undefined) setDraft((now) => now || kept);
    });
  }, [conversationId]);
  const write = (value: string) => {
    setDraft(value);
    saveDraft(conversationId, value);
  };
  return [draft, write] as const;
}

/** The text that is being written, and what happens when it is sent. */
export function useComposer({
  conversationId,
  replyTo,
  editing,
  onDone,
}: Composing) {
  const saveEdit = useSaveEdit();
  const [changed, setChanged] = useState<string>();
  const [draft, setDraft] = useDraft(conversationId);
  const typing = useTypingSignal(conversationId);
  const input = useRef<HTMLTextAreaElement>(null);
  const text = editing ? (changed ?? editing.text ?? "") : draft;

  useEffect(() => {
    if (editing || replyTo) input.current?.focus();
  }, [editing, replyTo]);

  const write = (value: string) => {
    if (editing) {
      setChanged(value);
      return;
    }
    setDraft(value);
    if (value !== "") typing.writes();
  };
  const cancel = () => {
    setChanged(undefined);
    onDone();
  };
  const submit = () => {
    const value = text.trim();
    if (value === "") return;
    if (editing) {
      saveEdit(editing, value, cancel);
      return;
    }
    sendText(conversationId, value, replyTo);
    write("");
    typing.stop();
    onDone();
  };
  const like = () => {
    enqueue({ conversationId, type: "LIKE" });
    playSound("sent");
  };

  return { text, write, submit, like, cancel, input };
}
