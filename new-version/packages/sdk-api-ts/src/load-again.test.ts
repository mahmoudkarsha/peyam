import { describe, expect, it } from "vitest";

import { ApiError } from "./api-fetch";
import { loadAgain } from "./load-again";

describe("loadAgain", () => {
  it("tries again after a failure, but not after a refusal or an overload", () => {
    expect(loadAgain.retry(0, new ApiError(0, "NO_CONNECTION"))).toBe(true);
    expect(loadAgain.retry(3, new ApiError(500, "INTERNAL_ERROR"))).toBe(false);
    expect(loadAgain.retry(0, new ApiError(404, "NOT_FOUND"))).toBe(false);
    expect(loadAgain.retry(0, new ApiError(503, "OVERLOADED"))).toBe(false);
    expect(loadAgain.retryDelay(1)).toBe(400);
  });

  it("loads again later only when the API is overloaded", () => {
    const after = (error: ApiError) =>
      loadAgain.refetchInterval({
        state: { error, errorUpdatedAt: 5_001 },
      } as never);

    expect(after(new ApiError(503, "OVERLOADED", { retryAfter: 2 }))).toBe(
      2_001,
    );
    expect(after(new ApiError(503, "OVERLOADED"))).toBe(10_001);
    expect(after(new ApiError(500, "INTERNAL_ERROR"))).toBe(false);
  });
});
