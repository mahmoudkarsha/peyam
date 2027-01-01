import { once } from "node:events";
import {
  createServer,
  type IncomingHttpHeaders,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { buffer } from "node:stream/consumers";

/** What the local API got. */
export interface Received {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

/** Writes the answer to one request. */
export type Answer = (response: ServerResponse, received: Received) => void;

/** A small API on this computer, with `window.__CONFIG__` set to its address. */
export async function startLocalApi() {
  const requests: Received[] = [];
  const answers: Answer[] = [];
  const server = createServer((request, response) => {
    void buffer(request).then((body) => {
      const received = {
        method: request.method ?? "",
        url: request.url ?? "",
        headers: request.headers,
        body: body.toString(),
      };
      requests.push(received);
      const answer = answers.length > 1 ? answers.shift() : answers[0];
      answer?.(response, received);
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  const address = `http://127.0.0.1:${String(port)}`;
  Object.assign(globalThis, { window: { __CONFIG__: { apiUrl: address } } });
  return {
    requests,
    /** The answers to the next requests, in order. The last one stays. */
    answer(...next: Answer[]) {
      requests.length = 0;
      answers.splice(0, answers.length, ...next);
    },
    async stop() {
      server.closeAllConnections();
      server.close();
      await once(server, "close");
    },
  };
}

/** An answer with JSON; a status of 400 and more is a Problem. */
export function json(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Answer {
  return (response) => {
    const type = status < 400 ? "application/json" : "application/problem+json";
    response
      .writeHead(status, { "Content-Type": type, ...headers })
      .end(JSON.stringify(body));
  };
}
