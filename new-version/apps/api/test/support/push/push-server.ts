import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";

/** What a push service got. */
export interface Arrived {
  readonly path: string;
  readonly headers: IncomingHttpHeaders;
  readonly body: Buffer;
}

/** What it answers. `undefined`: nothing, ever. */
export type Answer =
  | {
      readonly status: number;
      readonly headers?: Record<string, string>;
      readonly body?: object;
    }
  | undefined;

/** A push service on this computer. No test ever asks a real one. */
export class PushServer {
  readonly arrived: Arrived[] = [];
  /** By the path, the first that fits. Everything else is taken. */
  readonly answers: [start: string, answer: Answer][] = [];
  private readonly server: Server;

  constructor() {
    this.server = createServer((request, response) => {
      const parts: Buffer[] = [];
      request.on("data", (part: Buffer) => parts.push(part));
      request.on("end", () => {
        const path = request.url ?? "";
        const { headers } = request;
        this.arrived.push({ path, headers, body: Buffer.concat(parts) });
        const found = this.answers.find(([start]) => path.startsWith(start));
        const answer = found === undefined ? { status: 201 } : found[1];
        if (answer === undefined) return;
        response.writeHead(answer.status, answer.headers);
        response.end(
          answer.body === undefined ? undefined : JSON.stringify(answer.body),
        );
      });
    });
  }

  async open(): Promise<this> {
    await new Promise<void>((resolve) => {
      this.server.listen(0, "127.0.0.1", resolve);
    });
    return this;
  }

  get port(): number {
    return (this.server.address() as AddressInfo).port;
  }

  /** `http://127.0.0.1:54321` */
  get address(): string {
    return `http://127.0.0.1:${String(this.port)}`;
  }

  async close(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }
}
