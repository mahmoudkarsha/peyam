import { connect, type Socket } from "node:net";
import type { Readable } from "node:stream";
import {
  FileScanner,
  type ScanResult,
} from "../file-storage/check/file-scanner.js";

/** Where ClamAV is. */
export interface ClamavOptions {
  /** `CLAMAV_HOST` */
  readonly host: string;
  /** `CLAMAV_PORT` */
  readonly port: number;
}

/** No answer for this long counts as "down". While ClamAV loads new signatures, scans wait for it. */
const TIMEOUT_MS = 120_000;

/** Asks a ClamAV server, over its own small protocol: https://docs.clamav.net/manual/Usage/ClamdProtocol.html */
export class ClamavScanner extends FileScanner {
  constructor(private readonly options: ClamavOptions) {
    super();
  }

  async scan(body: Readable): Promise<ScanResult> {
    try {
      return resultOf(await this.ask("INSTREAM", body));
    } finally {
      body.destroy();
    }
  }

  /** The date of the virus signatures. When it is a week old, updating them has stopped (DEP-CLAMAV-05). */
  async signaturesFrom(): Promise<Date> {
    const answer = await this.ask("VERSION"); // ClamAV 1.5.5/28191/Sun Nov 22 06:27:13 2026
    const date = new Date(`${answer.split("/")[2] ?? ""} UTC`);
    if (Number.isNaN(date.getTime()))
      throw new Error(`ClamAV has no signatures: ${answer}`);
    return date;
  }

  /** Sends one command, and the file when there is one. Resolves with the answer. */
  private ask(command: string, body?: Readable): Promise<string> {
    return new Promise((resolve, reject) => {
      const socket = connect(this.options);
      let answer = "";
      socket.setTimeout(TIMEOUT_MS, () =>
        socket.destroy(new Error("ClamAV doesn't answer")),
      );
      socket.on("data", (data) => (answer += data.toString()));
      // ClamAV closes the connection after its answer, sometimes before it has read the whole file.
      const end = (error: Error) => {
        if (answer === "") reject(error);
        else resolve(withoutEnd(answer));
      };
      socket.on("error", end);
      socket.on("close", () => {
        end(new Error("ClamAV gave no answer"));
      });
      send(socket, command, body).catch((error: unknown) => {
        // A file that can't be read is an error, even if ClamAV has said something by then.
        if (body?.errored) reject(body.errored);
        socket.destroy(error as Error);
      });
    });
  }
}

/** Sends the command, then the file in parts: the length in four bytes, and the part. A length of 0 is the end. */
async function send(
  socket: Socket,
  command: string,
  body?: Readable,
): Promise<void> {
  socket.write(`z${command}\0`);
  if (body === undefined) return;
  for await (const part of body as AsyncIterable<Buffer>) {
    if (part.length === 0) continue;
    if (socket.destroyed || socket.writableEnded) return;
    const length = Buffer.alloc(4);
    length.writeUInt32BE(part.length);
    socket.write(length);
    if (!socket.write(part) && !socket.destroyed) await drained(socket);
  }
  socket.write(Buffer.alloc(4));
}

/** Waits until ClamAV has taken what was sent, so a large file never piles up in memory. */
function drained(socket: Socket): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      socket.off("drain", done).off("close", done);
      resolve();
    };
    socket.on("drain", done).on("close", done);
  });
}

function withoutEnd(answer: string): string {
  return answer.replace(/\0.*$/s, "").trim();
}

/** Only two answers are a result. Everything else means that the file was not checked. */
function resultOf(answer: string): ScanResult {
  if (answer === "stream: OK") return { isClean: true };
  const [, virus] = /^stream: (.+) FOUND$/.exec(answer) ?? [];
  if (virus === undefined)
    throw new Error(`ClamAV could not check the file: ${answer}`);
  return { isClean: false, virus };
}
