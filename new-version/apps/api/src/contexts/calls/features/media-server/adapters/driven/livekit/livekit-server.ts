import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ServerError } from "livekit-server-sdk";
import type { Env } from "@/config/env.schema.js";
import { MediaServerUnavailableError } from "../../../domain/media-server.errors.js";

/** Where LiveKit is, and what we sign with. */
export interface LiveKitAccount {
  /** Inside the network. */
  readonly url: string;
  /** For browsers and phones. */
  readonly publicUrl: string;
  readonly key: string;
  readonly secret: string;
}

/** Somebody waits for most of these calls, and no one repeats them but a job (DES-CALL-01). */
export const PATIENCE = { requestTimeout: 5, failover: false } as const;

/** The settings `LIVEKIT_*`. On when the public address is set: the app doesn't start when the others are missing then. */
@Injectable()
export class LiveKitServer {
  readonly account: LiveKitAccount | undefined;
  readonly records: boolean;

  constructor(config: ConfigService<Env, true>) {
    const publicUrl = config.get("LIVEKIT_PUBLIC_URL", { infer: true });
    this.account =
      publicUrl === undefined
        ? undefined
        : {
            url: config.getOrThrow("LIVEKIT_URL", { infer: true }),
            key: config.getOrThrow("LIVEKIT_API_KEY", { infer: true }),
            secret: config.getOrThrow("LIVEKIT_API_SECRET", { infer: true }),
            publicUrl: publicUrl.replace(/^http/, "ws"),
          };
    this.records =
      this.account !== undefined &&
      config.get("RECORDING_ENABLED", { infer: true });
  }
}

/** Whether LiveKit says that what we named isn't there. */
export const isMissing = (error: unknown): boolean =>
  error instanceof ServerError &&
  (error.code === "not_found" || error.status === 404);

/**
 * What goes into the log of a failed call. The error of LiveKit can name the room, and the one of a recording its file, so only what says
 * nothing about a call stays.
 */
export function unavailable(error: unknown): MediaServerUnavailableError {
  return new MediaServerUnavailableError({
    cause: new Error(`The media server failed: ${whatOf(error)}`),
  });
}

function whatOf(error: unknown): string {
  if (error instanceof ServerError)
    return `${String(error.status)} ${error.code ?? ""}`.trim();
  return error instanceof Error ? error.name : "unknown";
}
