import {
  deleteFile,
  getFile,
  sendMessage,
  type File as ApiFile,
  type Message,
  type NewMessage,
} from "@/shared/http";
import { externalStore, useStore } from "@/shared/live/external-store";
import { isLive, sendLive } from "@/shared/live/live";
import { localStore } from "@/shared/live/local-store";
import { isPassing, nextToSend, type OutboxItem } from "../domain/outbox";
import { failureCode } from "./codes";
import { uploadFile } from "./upload";

// The messages that wait. They are in the offline store, so that they go out also after the tab was closed. Each goes out
// once: the server knows it by its `clientMessageId`.

const TRY_AGAIN_MS = 5_000;

const items = externalStore<readonly OutboxItem[]>([]);
const progress = externalStore<ReadonlyMap<string, number>>(new Map());
const uploads = new Map<string, AbortController>();
let onSent: (message: Message) => void = () => undefined;
let isSending = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const keyOf = (id: string) => `outbox/${id}`;

function save(item: OutboxItem): void {
  items.set([...items.get().filter(({ id }) => id !== item.id), item]);
  void localStore.set(keyOf(item.id), item);
}

function remove(id: string): void {
  uploads.get(id)?.abort();
  uploads.delete(id);
  items.set(items.get().filter((item) => item.id !== id));
  void localStore.delete(keyOf(id));
}

const find = (id: string) => items.get().find((item) => item.id === id);

function change(id: string, changes: Partial<OutboxItem>): void {
  const item = find(id);
  if (item) save({ ...item, ...changes });
}

function later(): void {
  clearTimeout(timer);
  timer = setTimeout(pump, TRY_AGAIN_MS);
}

/** Starts the uploads and sends what is ready. Safe to call at any time. */
export function pump(): void {
  for (const item of items.get())
    if (item.status === "waiting" && item.file?.blob && !item.fileId)
      void upload(item);
  void sendAll();
}

async function upload(item: OutboxItem): Promise<void> {
  const { blob, name, contentType } = item.file ?? {};
  if (!blob || name === undefined || contentType === undefined) return;
  const abort = new AbortController();
  uploads.set(item.id, abort);
  change(item.id, { status: "uploading" });
  try {
    const file = await uploadFile(
      { blob, name, contentType },
      {
        signal: abort.signal,
        onProgress: (part) => {
          progress.set(new Map(progress.get()).set(item.id, part));
        },
      },
    );
    uploaded(item.id, file);
  } catch (error) {
    if (!abort.signal.aborted) failed(item.id, failureCode(error));
  } finally {
    uploads.delete(item.id);
  }
}

function uploaded(id: string, file: ApiFile): void {
  const item = find(id);
  if (!item?.file) return;
  const { blob: _blob, ...kept } = item.file;
  save({ ...item, file: kept, fileId: file.id, status: "checking" });
  fileChecked(file);
}

function failed(id: string, code: string): void {
  if (isPassing(code)) {
    change(id, { status: "waiting" });
    later();
  } else change(id, { status: "failed", error: code });
}

/** `FILE_CHECKED`, or the state that was asked for. */
export function fileChecked(file: ApiFile): void {
  const item = items.get().find(({ fileId }) => fileId === file.id);
  if (!item || file.status === "PENDING") return;
  if (file.status === "REJECTED")
    save({ ...item, status: "failed", error: "FILE_REJECTED" });
  else {
    save({ ...item, status: "waiting" });
    pump();
  }
}

async function sendAll(): Promise<void> {
  if (isSending) return;
  isSending = true;
  try {
    let next = nextToSend(items.get());
    while (next && (await sendOne(next))) next = nextToSend(items.get());
  } finally {
    isSending = false;
  }
}

/** @returns Whether the next one may go. */
async function sendOne(item: OutboxItem): Promise<boolean> {
  try {
    const message = await deliver(item);
    remove(item.id);
    onSent(message);
    return true;
  } catch (error) {
    const code = failureCode(error);
    if (code === "FILE_NOT_READY") {
      change(item.id, { status: "checking" });
      return true;
    }
    failed(item.id, code);
    return !isPassing(code);
  }
}

async function deliver(item: OutboxItem): Promise<Message> {
  const { conversationId, id, type, text, fileId, replyTo } = item;
  const message: NewMessage = {
    clientMessageId: id,
    type,
    ...(text === undefined ? {} : { text }),
    ...(fileId === undefined ? {} : { fileId }),
    ...(replyTo === undefined ? {} : { replyToMessageId: replyTo.id }),
  };
  if (!isLive()) return sendMessage(conversationId, message);
  const reply = await sendLive("MESSAGE_SEND", { conversationId, message });
  if (!reply.message) throw new Error("MESSAGE_SEND answered without message");
  return reply.message;
}

/** Reads what waited from before, and says who is told of a stored message. */
export async function startOutbox(
  sent: (message: Message) => void,
): Promise<void> {
  onSent = sent;
  const stored = await localStore.list<OutboxItem>("outbox/");
  const known = new Set(items.get().map(({ id }) => id));
  items.set([
    ...items.get(),
    ...stored
      .filter(({ id }) => !known.has(id))
      // An upload that a closed tab cut off begins again.
      .map((item) =>
        item.status === "uploading"
          ? { ...item, status: "waiting" as const }
          : item,
      ),
  ]);
  pump();
}

/** Asks for the files whose check may have ended while nobody listened. */
export async function recheckFiles(): Promise<void> {
  for (const { status, fileId } of items.get())
    if (status === "checking" && fileId !== undefined)
      await getFile(fileId).then(fileChecked, () => undefined);
}

/** A new message, in the order of writing. */
export function enqueue(
  item: Omit<OutboxItem, "id" | "createdAt" | "order" | "status">,
): void {
  const last = Math.max(0, ...items.get().map(({ order }) => order));
  save({
    ...item,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    order: Math.max(Date.now(), last + 1),
    status: "waiting",
  });
  pump();
}

/** The server has it: it waits no longer. */
export function confirmSent(clientMessageId: string): void {
  if (find(clientMessageId)) remove(clientMessageId);
}

/** Tries a refused one again. */
export function retryMessage(id: string): void {
  const item = find(id);
  if (!item) return;
  const { error: _error, fileId, ...rest } = item;
  // A refused file can't be sent again: only one whose content is still here is uploaded anew.
  save({
    ...rest,
    status: "waiting",
    ...(fileId !== undefined && item.error !== "FILE_REJECTED"
      ? { fileId }
      : {}),
  });
  pump();
}

/** Throws a waiting one away, with its file. */
export function discardMessage(id: string): void {
  const fileId = find(id)?.fileId;
  remove(id);
  if (fileId !== undefined) void deleteFile(fileId).catch(() => undefined);
}

/** What waits for a conversation that is gone is thrown away. */
export function dropConversation(conversationId: string): void {
  for (const item of items.get())
    if (item.conversationId === conversationId) remove(item.id);
}

/** Forgets everything in memory. The store is wiped by its owner. */
export function clearOutbox(): void {
  clearTimeout(timer);
  for (const abort of uploads.values()) abort.abort();
  uploads.clear();
  items.set([]);
  progress.set(new Map());
}

/** Stops trying until the next session. */
export function pauseOutbox(): void {
  clearTimeout(timer);
  onSent = () => undefined;
}

/** What waits, in the order of writing. */
export function useOutbox(): readonly OutboxItem[] {
  return useStore(items).toSorted((a, b) => a.order - b.order);
}

/** How much of a large file is sent, from 0 to 1. */
export function useUploadProgress(id: string): number | undefined {
  return useStore(progress).get(id);
}

/** Follows what waits, outside React. */
export function watchOutbox(
  listener: (waiting: readonly OutboxItem[]) => void,
): () => void {
  return items.subscribe(() => {
    listener(items.get());
  });
}
