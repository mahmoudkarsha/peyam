import type { IncomingMessage } from "node:http";
import type { INestApplication } from "@nestjs/common";

/** What Fastify found for a request. Express notes it on the request itself. */
const fastifyRoutes = new WeakMap<IncomingMessage, string>();

/**
 * The name of a request in the log: `GET /v1/orders/{id}`. Never the real address, which has IDs in it.
 * A request without a known route, or whose route isn't found yet, is `GET (no route)`.
 */
export function routeName(request: IncomingMessage): string {
  const pattern = fastifyRoutes.get(request) ?? expressRoute(request);
  const path = pattern?.replaceAll(/[:*](\w+)/g, "{$1}") ?? "(no route)";
  return `${request.method ?? "GET"} ${path}`;
}

/** Fastify tells the route only to its own hooks. Express needs nothing. */
export function noteFastifyRoutes(app: INestApplication): void {
  const adapter = app.getHttpAdapter();
  if (adapter.getType() !== "fastify") return;
  const fastify = adapter.getInstance() as Fastify;
  fastify.addHook("onRequest", (request, _reply, done) => {
    if (request.routeOptions.url !== undefined)
      fastifyRoutes.set(request.raw, request.routeOptions.url);
    done();
  });
}

/** The little of Fastify that is used here, so that Express projects don't need its package. */
interface Fastify {
  addHook: (
    name: "onRequest",
    hook: (request: FastifyRequest, reply: unknown, done: () => void) => void,
  ) => void;
}

interface FastifyRequest {
  raw: IncomingMessage;
  routeOptions: { url?: string };
}

function expressRoute(
  request: IncomingMessage & { route?: { path?: unknown } },
): string | undefined {
  const path = request.route?.path;
  return typeof path === "string" ? path : undefined;
}
