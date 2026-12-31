import { describe, expect, it } from "vitest";
import { requireThisComputer } from "./seed-guard.js";

const LOCAL = {
  ENVIRONMENT: "local",
  DATABASE_URL: "postgresql://app:secret@localhost:5432/peyam",
  MEMORY_CACHE_URL: "redis://127.0.0.1:6379",
  MEMORY_STORE_URL: "redis://[::1]:6479",
};

describe("requireThisComputer", () => {
  it("lets this computer through", () => {
    expect(() => {
      requireThisComputer(LOCAL);
    }).not.toThrow();
  });

  it.each(["production", "staging"])("refuses ENVIRONMENT %s", (name) => {
    expect(() => {
      requireThisComputer({ ...LOCAL, ENVIRONMENT: name });
    }).toThrow("ENVIRONMENT is local");
  });

  it.each(["DATABASE_URL", "MEMORY_CACHE_URL", "MEMORY_STORE_URL"])(
    "refuses another computer in %s, and doesn't repeat the address",
    (name) => {
      const address = "postgresql://app:secret@db.example.test:5432/peyam";

      expect(() => {
        requireThisComputer({ ...LOCAL, [name]: address });
      }).toThrow(
        new Error(
          `${name} isn't an address on this computer, so nothing was changed.`,
        ),
      );
    },
  );

  it("refuses what is no address", () => {
    expect(() => {
      requireThisComputer({ ...LOCAL, DATABASE_URL: "localhost" });
    }).toThrow("DATABASE_URL");
  });
});
