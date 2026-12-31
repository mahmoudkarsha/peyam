import type { NextFunction, Request, Response } from "express";
import { sendProblem } from "@/shared/running/requests/problem.js";
import { CLIENT_ADDRESS_HEADER } from "./auth.js";

/** Logins are small. Whoever sends more wants to fill our memory (SEC-IO-01d). */
const MAX_BYTES = 100_000;

/** Tells Better Auth the visitor's address as Express found it, so that the whole app has the same one. */
export function passOnClientAddress(
  request: Request,
  _response: Response,
  next: NextFunction,
): void {
  request.headers[CLIENT_ADDRESS_HEADER] = request.ip ?? "";
  next();
}

/** Refuses a request to the login that is too large, or doesn't say how large it is. Better Auth would read all of it. */
export function refuseLargeLogin(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const { "content-length": length, "transfer-encoding": encoding } =
    request.headers;
  if (encoding === undefined && Number(length ?? 0) <= MAX_BYTES) {
    next();
    return;
  }
  sendProblem(response, {
    status: 400,
    code: "VALIDATION_FAILED",
    title: "The request is too large",
    instance: request.originalUrl.split("?", 1)[0] ?? "",
  });
}
