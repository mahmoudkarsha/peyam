import { randomInt } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";

/** The web app's address, as a browser sends it with every change. */
export const WEB = "http://web.test";

/** Sends requests as somebody. */
export interface Requests {
  get: (path: string) => request.Test;
  post: (path: string, body?: object) => request.Test;
  patch: (path: string, body: object) => request.Test;
  put: (path: string, body: object) => request.Test;
  delete: (path: string) => request.Test;
  /** What a browser asks before it sends something to another website. */
  options: (path: string) => request.Test;
}

/** Sends every request with these headers. Without any, it is a stranger. */
export function requestsWith(
  app: NestExpressApplication,
  headers: Readonly<Record<string, string>>,
): Requests {
  // Everybody has an address of their own, or together they would reach the limits for one.
  const address = `20.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
  const all = { "X-Forwarded-For": address, ...headers };
  const agent = () => request(app.getHttpServer());
  return {
    get: (path) => agent().get(path).set(all),
    post: (path, body) => agent().post(path).set(all).send(body),
    patch: (path, body) => agent().patch(path).set(all).send(body),
    put: (path, body) => agent().put(path).set(all).send(body),
    delete: (path) => agent().delete(path).set(all),
    options: (path) => agent().options(path).set(all),
  };
}
