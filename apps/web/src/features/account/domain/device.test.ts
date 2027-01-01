import { describe, expect, it } from "vitest";
import { deviceOf, isHandheld } from "./device";

const WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/161.0.0.0 Safari/537.36";

describe("deviceOf", () => {
  it.each([
    [WINDOWS, "Chrome · Windows"],
    [`${WINDOWS} Edg/161.0.0.0`, "Edge · Windows"],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
      "Safari · iPhone",
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Firefox/150.0",
      "Firefox · Linux",
    ],
  ])("names the browser and the system of %s", (userAgent, device) => {
    expect(deviceOf(userAgent)).toBe(device);
  });

  it.each([undefined, "", "curl/8.0"])("knows nothing of %j", (userAgent) => {
    expect(deviceOf(userAgent)).toBeUndefined();
  });
});

it("tells phones from computers", () => {
  expect(isHandheld("Mozilla/5.0 (Linux; Android 16) Mobile")).toBe(true);
  expect(isHandheld(WINDOWS)).toBe(false);
});
