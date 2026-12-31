import type { NestExpressApplication } from "@nestjs/platform-express";
import { toNodeHandler } from "better-auth/node";
import { Logger } from "nestjs-pino";
import { runningSettings } from "./config/running.config.js";
import {
  passOnClientAddress,
  refuseLargeLogin,
} from "./shared/authentication/client-address.js";
import { loginAnswer } from "./shared/authentication/login-answer.js";
import { LoginLibrary } from "./shared/authentication/login-library.js";
import { watchAnswers } from "./shared/security-events/security-events.js";

/** What `NestFactory.create` and the tests both need: Better Auth reads the body of its requests itself. */
export const APP_OPTIONS = { bodyParser: false, bufferLogs: true } as const;

/** The largest body of a request (SEC-IO-01). Files don't come this way. */
const LARGEST_BODY = "1mb";

/** Everything around the modules, in the order in which a request meets it. The tests use it too. */
export function configureApp(app: NestExpressApplication): void {
  app.useLogger(app.get(Logger));
  // Caddy, and on a server the platform's proxy in front of it. Both are in a private network, and nobody else is (DEP-GW-07d).
  app.set("trust proxy", ["loopback", "linklocal", "uniquelocal"]);
  app.disable("x-powered-by");
  // Only for our own web apps, with their cookies (SEC-HTTP-04).
  app.enableCors({
    origin: [...runningSettings.corsOrigins],
    credentials: true,
    exposedHeaders: ["Retry-After", "Location"],
  });
  app.use(watchAnswers);
  const library = app.get(LoginLibrary);
  app.use(
    "/api/auth",
    refuseLargeLogin,
    passOnClientAddress,
    toNodeHandler(async (request) => loginAnswer(library.auth, request)),
  );
  // A small compressed body can become gigabytes, so none is unpacked (SEC-IO-01d).
  app.useBodyParser("json", {
    limit: LARGEST_BODY,
    inflate: false,
    // A change is a JSON Merge Patch (API-DES-02).
    type: ["application/json", "application/merge-patch+json"],
  });
}
