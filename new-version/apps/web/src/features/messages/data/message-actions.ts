import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteMessage,
  getFile,
  getOrganizationSettings,
  listMessages,
  updateMessage,
  type Conversation,
  type Message,
} from "@/shared/http";
import { sendLive } from "@/shared/live/live";
import { safeHref } from "../domain/links";
import { historyKey, takeMessages, type History } from "./history";

/** What the organization allows, such as the largest upload. */
export function useSettings() {
  return useQuery({
    queryKey: ["chat", "settings"],
    queryFn: ({ signal }) => getOrganizationSettings({ signal }),
  });
}

/** Changes the text of an own message. */
export function useEditMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) =>
      updateMessage(id, { text }),
    onSuccess: (message) => takeMessages(client, [message]),
  });
}

/** Deletes a message for everybody. */
export function useDeleteMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (message: Message) => deleteMessage(message.id),
    onSuccess: async (_, message) => {
      const now = new Date().toISOString();
      const { text: _text, file: _file, replyTo: _replyTo, ...rest } = message;
      // What the server says comes live too; this is for who has no connection.
      const shown = client.getQueryData<History>(
        historyKey(message.conversationId),
      );
      if (shown)
        await takeMessages(client, [
          { ...rest, deletedAt: now, changedAt: now },
        ]);
    },
  });
}

/** Says that the person writes, or stopped. Without a connection nobody needs to know. */
export function sendTyping(conversationId: string, typing: boolean): void {
  void sendLive("TYPING_SEND", { conversationId, typing }).catch(
    () => undefined,
  );
}

/** Asks the other person for attention. */
export function usePoke(conversationId: string) {
  return useMutation({
    mutationFn: () => sendLive("POKE_SEND", { conversationId }),
    networkMode: "always",
  });
}

/** Asks for a link and saves the file. */
export function useDownload() {
  return useMutation({
    mutationFn: async (fileId: string) => {
      const { downloadUrl, name } = await getFile(fileId);
      const href = safeHref(downloadUrl ?? "");
      if (href === undefined) throw new Error("A file without download link");
      const link = document.createElement("a");
      link.href = href;
      link.download = name;
      link.rel = "noopener noreferrer";
      link.click();
    },
  });
}

/** The bytes of a sound, for its waveform. */
export async function loadSound(fileId: string): Promise<ArrayBuffer> {
  const { downloadUrl } = await getFile(fileId);
  const response = await fetch(safeHref(downloadUrl ?? "") ?? "");
  if (!response.ok) throw new Error("The sound couldn't be loaded");
  return response.arrayBuffer();
}

/** Every message of a conversation, the oldest first. */
async function everything(conversationId: string): Promise<Message[]> {
  const all: Message[] = [];
  let beforeNumber: number | undefined;
  let hasMore = true;
  while (hasMore) {
    const page = await listMessages(conversationId, {
      limit: 100,
      ...(beforeNumber === undefined ? {} : { beforeNumber }),
    });
    all.unshift(...page.items);
    beforeNumber = page.items[0]?.number;
    hasMore = page.hasMore && beforeNumber !== undefined;
  }
  return all;
}

/** What the file of an export holds. */
function exportOf(
  { id, type }: Conversation,
  title: string,
  messages: readonly Message[],
) {
  return {
    exportedAt: new Date().toISOString(),
    conversation: { id, type, title },
    messages: messages.map((message) => ({
      at: message.createdAt,
      from: message.sender.name,
      type: message.type,
      text: message.text,
      file: message.file?.name,
      deleted: message.deletedAt !== undefined,
      edited: message.editedAt !== undefined,
    })),
  };
}

/** Hands the browser a file to save, named after the conversation and the day. */
function saveAsFile(data: ReturnType<typeof exportOf>): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  const name = data.conversation.title.replaceAll(/[^\p{L}\p{N}._-]+/gu, "_");
  link.download = `${name || "chat"}-${data.exportedAt.slice(0, 10)}.json`;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1_000);
}

/** Saves a conversation as a file of the person's own. */
export function useExport(conversation: Conversation, title: string) {
  return useMutation({
    mutationFn: async () => {
      const messages = await everything(conversation.id);
      saveAsFile(exportOf(conversation, title, messages));
    },
  });
}
