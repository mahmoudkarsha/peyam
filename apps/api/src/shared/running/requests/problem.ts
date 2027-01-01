import type { ServerResponse } from "node:http";
import { trace } from "@opentelemetry/api";

/** The parts of a Problem Details answer that differ (DES-ERR-05). */
export interface Problem {
  status: number;
  code: string;
  title: string;
  /** The path of the request. */
  instance: string;
}

/** Answers with Problem Details, without NestJS and its exception filter. */
export function sendProblem(response: ServerResponse, problem: Problem): void {
  const traceId = trace.getActiveSpan()?.spanContext().traceId;
  const body = {
    type: "about:blank",
    ...problem,
    ...(traceId === undefined ? {} : { traceId }),
  };
  response
    .writeHead(problem.status, { "Content-Type": "application/problem+json" })
    .end(JSON.stringify(body));
}
