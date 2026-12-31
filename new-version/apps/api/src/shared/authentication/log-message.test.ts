import { Logger } from "@nestjs/common";
import { APIError } from "better-auth/api";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { logMessage } from "./log-message.js";

const LEVELS = ["error", "warn", "debug"] as const;
const said = () =>
  LEVELS.flatMap((level) =>
    vi.mocked(Logger.prototype[level]).mock.calls.map((call) => [level, call]),
  );

describe("what the login writes into the log", () => {
  beforeEach(() => {
    for (const level of LEVELS)
      vi.spyOn(Logger.prototype, level).mockReturnValue(undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps the level, without what comes with the message", () => {
    logMessage("error", "The database is gone", { email: "a@example.com" });
    logMessage("warn", "A setting is missing");
    logMessage("info", "Started");

    expect(said()).toEqual([
      ["error", ["The database is gone"]],
      ["warn", ["A setting is missing"]],
      ["debug", ["Started"]],
    ]);
  });

  it("makes no error of a caller's mistake, such as a wrong password", () => {
    logMessage(
      "error",
      "Failed to check the password:",
      new APIError("UNAUTHORIZED"),
    );

    expect(said()).toEqual([["debug", ["Failed to check the password:"]]]);
  });

  it("keeps an error of the login itself", () => {
    const failure = new APIError("INTERNAL_SERVER_ERROR");
    logMessage("error", "Failed to check the password:", failure);

    expect(said()).toEqual([["error", ["Failed to check the password:"]]]);
  });
});
