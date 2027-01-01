import { Readable } from "node:stream";
import { fileTypeFromStream } from "file-type";

const TEXT_TYPES: ReadonlySet<string> = new Set(["text/plain", "text/csv"]);

/**
 * Whether the content is what the client said it is (SEC-IO-05b), from the first bytes of the file.
 * Text has no such bytes, so for text it is enough that no known type is found and that there is no binary zero.
 */
export async function hasType(contentType: string, open: () => Promise<Readable>): Promise<boolean> {
  const body = await open();
  try {
    const found = await fileTypeFromStream(Readable.toWeb(body) as ReadableStream<Uint8Array>);
    if (found !== undefined) return found.mime === contentType;
  } finally {
    body.destroy();
  }
  return TEXT_TYPES.has(contentType) && isText(await open());
}

async function isText(body: Readable): Promise<boolean> {
  for await (const chunk of body) {
    return !(chunk as Buffer).includes(0); // leaving the loop also closes the file
  }
  return true;
}
