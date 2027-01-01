import { Readable } from "node:stream";
import { fileTypeFromBuffer, fileTypeFromStream } from "file-type";
import { isNamedText, PLAIN_TEXT, supportedType } from "../domain/file-type.js";

/**
 * The type of a content, read from its first bytes and never from its name (SEC-IO-05b). Only plain text has none: it is text when it is
 * called `.txt` and all of it is UTF-8.
 *
 * @returns Undefined when it is none that people can send.
 */
export async function typeOfBuffer(
  content: Buffer,
  name: string,
): Promise<string | undefined> {
  const found = await detected(async () => fileTypeFromBuffer(content));
  if (found !== "NONE") return supportedType(found);
  return isNamedText(name) && (await isText([content]))
    ? PLAIN_TEXT
    : undefined;
}

/** The same for a content that is too large for the memory. It is opened again for each look at it. */
export async function typeOfStream(
  open: () => Promise<Readable>,
  name: string,
): Promise<string | undefined> {
  const body = await open();
  let broken: unknown;
  body.on("error", (error) => (broken = error));
  const found = await detected(async () =>
    fileTypeFromStream(Readable.toWeb(body) as ReadableStream<Uint8Array>),
  ).finally(() => body.destroy());
  // The storage failed, and not the content.
  if (broken !== undefined) throw broken as Error;
  if (found !== "NONE") return supportedType(found);
  if (!isNamedText(name)) return undefined;
  return (await isText(await open())) ? PLAIN_TEXT : undefined;
}

async function detected(
  look: () => Promise<{ readonly mime: string } | undefined>,
): Promise<string> {
  try {
    return (await look())?.mime ?? "NONE";
  } catch {
    // Something that starts like a known type and can't be read is none.
    return "application/octet-stream";
  }
}

async function isText(
  parts: Iterable<Buffer> | AsyncIterable<Buffer>,
): Promise<boolean> {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  for await (const part of parts) {
    if (part.includes(0)) return false;
    if (!canDecode(decoder, part)) return false;
  }
  return canDecode(decoder);
}

/** Without a part, whether the last character was whole. */
function canDecode(decoder: TextDecoder, part?: Buffer): boolean {
  try {
    decoder.decode(part, { stream: part !== undefined });
    return true;
  } catch {
    return false;
  }
}
