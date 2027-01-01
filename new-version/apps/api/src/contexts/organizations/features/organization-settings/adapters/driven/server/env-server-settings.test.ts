import type { ConfigService } from "@nestjs/config";
import { describe, expect, it } from "vitest";
import type { Env } from "@/config/env.schema.js";
import { EnvServerSettings } from "./env-server-settings.js";

const abilitiesWith = (env: Partial<Env>) => {
  const all: Partial<Env> = {
    EGRESS_ENABLED: false,
    MAX_UPLOAD_MIB: 100,
    ...env,
  };
  return new EnvServerSettings({
    get: (name: keyof Env) => all[name],
  } as unknown as ConfigService<Env, true>).abilities();
};
const LIVEKIT_URL = "wss://media.example.test";

describe("what the server can do", () => {
  it("has group calls with a media server, and recordings only with its recorder too", () => {
    const answers = [
      abilitiesWith({}),
      abilitiesWith({ LIVEKIT_URL }),
      abilitiesWith({ EGRESS_ENABLED: true }),
      abilitiesWith({ LIVEKIT_URL, EGRESS_ENABLED: true }),
    ];

    expect(
      answers.map((one) => [one.groupCallsAvailable, one.recordingAvailable]),
    ).toEqual([
      [false, false],
      [true, false],
      [false, false],
      [true, true],
    ]);
  });

  it("takes uploads up to its own limit, in bytes", () => {
    expect(abilitiesWith({ MAX_UPLOAD_MIB: 2 }).maxUploadSizeBytes).toBe(
      2 * 1024 * 1024,
    );
  });
});
