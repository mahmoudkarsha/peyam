import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { Logger } from "@nestjs/common";
import type { OverloadWatcher } from "../overload/overload-watcher.js";
import type { RunningSettings } from "../running-settings.js";
import type { RunningTask, RunningTasks } from "../running-tasks.js";
import { sendProblem } from "./problem.js";
import { routeName } from "./route-name.js";

const RETRY_AFTER_SECONDS = 10;
const SLOW_MS = 1000;
/** What a proxy's log calls a request whose caller went away before the answer. */
const CALLER_LEFT = 499;

interface OpenRequest extends RunningTask {
  response: ServerResponse;
  path: string;
}

/**
 * Every request comes through here first: before the login, the body and NestJS itself. So a refusal costs next to
 * nothing, and works the same with Express and Fastify.
 */
export class RequestGate {
  private readonly logger = new Logger(RequestGate.name);
  private readonly settings: RunningSettings;
  private readonly tasks: RunningTasks;
  private readonly watcher: OverloadWatcher;
  private readonly open = new Set<OpenRequest>();
  private server?: Server;
  private stopping = false;

  constructor(
    settings: RunningSettings,
    tasks: RunningTasks,
    watcher: OverloadWatcher,
  ) {
    this.settings = settings;
    this.tasks = tasks;
    this.watcher = watcher;
  }

  /** Puts itself before everything that answers requests now. */
  install(server: Server): void {
    this.server = server;
    const handlers = server.listeners("request");
    server.removeAllListeners("request");
    server.on("request", (request, response) => {
      this.receive(request, response, () => {
        for (const handle of handlers) handle.call(server, request, response);
      });
    });
  }

  /**
   * Takes no new connections. A request that still comes over an old one gets its answer, and then that connection is
   * closed too (PROD-STOP-01).
   */
  close(): void {
    this.stopping = true;
    for (const { response } of this.open) closeAfter(response);
    // Also closes the connections that wait for a next request.
    this.server?.close();
  }

  /** Ends the requests that took too long. Nobody knows how much of their work was done. */
  cutOff(): void {
    for (const { response, path } of this.open) {
      if (response.headersSent) response.destroy();
      else
        sendProblem(response, {
          status: 500,
          code: "INTERNAL_ERROR",
          title: "Unexpected error",
          instance: path,
        });
    }
  }

  private receive(
    request: IncomingMessage,
    response: ServerResponse,
    handle: () => void,
  ): void {
    const path = (request.url ?? "/").split("?", 1)[0] ?? "/";
    if (this.stopping) closeAfter(response);
    if (path.startsWith("/health/")) {
      if (this.stopping && path === "/health/ready") answerDown(response);
      else handle();
    } else if (
      !isNeverRefused(request, path) &&
      this.watcher.refusesRequest()
    ) {
      this.refuse(request, response, path);
    } else {
      this.follow(request, response, path, handle);
    }
  }

  /** Has the request in the list as long as it is open. */
  private follow(
    request: IncomingMessage,
    response: ServerResponse,
    path: string,
    handle: () => void,
  ): void {
    const task: OpenRequest = {
      kind: "request",
      // Found when somebody asks: the route isn't known yet.
      get name() {
        return routeName(request);
      },
      startedAt: performance.now(),
      response,
      path,
    };
    this.tasks.start(task);
    this.open.add(task);
    response.once("close", () => {
      this.open.delete(task);
      this.logIfSlow(task, this.tasks.end(task));
    });
    this.tasks.within(task, handle);
  }

  private refuse(
    request: IncomingMessage,
    response: ServerResponse,
    path: string,
  ): void {
    this.watcher.countRefused();
    const { origin } = request.headers;
    if (this.settings.corsOrigins.length > 0)
      response.setHeader("Vary", "Origin");
    if (origin !== undefined && this.settings.corsOrigins.includes(origin)) {
      // Without these, a web app on another origin sees only "no connection".
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Access-Control-Allow-Credentials", "true");
      response.setHeader("Access-Control-Expose-Headers", "Retry-After");
    }
    response.setHeader("Retry-After", RETRY_AFTER_SECONDS);
    sendProblem(response, {
      status: 503,
      code: "OVERLOADED",
      title: "Too much load at the moment",
      instance: path,
    });
  }

  private logIfSlow({ name, response }: OpenRequest, tookMs: number): void {
    if (
      !this.settings.logSlowRequests ||
      tookMs <= SLOW_MS ||
      isStream(response)
    )
      return;
    this.logger.warn(
      {
        "event.name": "request.slow",
        route: name,
        status: response.writableFinished ? response.statusCode : CALLER_LEFT,
        durationMs: Math.round(tookMs),
      },
      "A request was slow",
    );
  }
}

/** The operations console must work during the overload, and a preflight has no way to say "busy" (PROD-LOAD-03c). */
function isNeverRefused({ method }: IncomingMessage, path: string): boolean {
  return (
    method === "OPTIONS" ||
    path === "/v1/operations" ||
    path.startsWith("/v1/operations/")
  );
}

/** A stream of events is open for long by design (API-STR). */
function isStream(response: ServerResponse): boolean {
  return response.getHeader("content-type") === "text/event-stream";
}

function closeAfter(response: ServerResponse): void {
  if (!response.headersSent) response.setHeader("Connection", "close");
}

function answerDown(response: ServerResponse): void {
  response
    .writeHead(503, { "Content-Type": "application/json" })
    .end('{"status":"DOWN"}');
}
