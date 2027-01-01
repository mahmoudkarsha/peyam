import type { IncomingMessage } from "node:http";
import { PayloadTooLargeException } from "@nestjs/common";

const LARGEST = 1024 * 1024;

/**
 * The body of a request exactly as it came, because a signature covers it. Only for a type that the app itself doesn't read (`configure-app.ts`).
 *
 * @throws PayloadTooLargeException above 1 MiB, and without reading on.
 */
export async function rawBodyOf(request: IncomingMessage): Promise<Buffer> {
  const parts: Buffer[] = [];
  let size = 0;
  // `for await` would close the connection before the answer is written.
  const chunks = request.iterator({ destroyOnReturn: false });
  for await (const part of chunks) {
    const bytes = part as Buffer;
    size += bytes.length;
    if (size > LARGEST) throw new PayloadTooLargeException();
    parts.push(bytes);
  }
  return Buffer.concat(parts);
}
