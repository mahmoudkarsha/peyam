import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { safeAddress, withoutSecrets } from "./without-secrets.js";

const secret = randomBytes(32).toString("base64url");
const page = `/api/auth/reset-password/${secret}`;

describe("an address that is written down", () => {
  it.each([
    [page, "/api/auth/reset-password/…"],
    [`${page}/more/1`, "/api/auth/reset-password/…/more/1"],
    [`${page}?view=1`, "/api/auth/reset-password/…?view=1"],
    ["/api/auth/reset-password/wrong", "/api/auth/reset-password/…"],
  ])("has no secret in it: %#", (address, expected) => {
    expect(withoutSecrets(address)).toBe(expected);
  });

  it.each([
    "/api/auth/reset-password",
    "/api/auth/reset-password/0192f4a1-0000-7000-8000-000000000001",
    "/v1/organizations/1",
  ])("stays as it is without one: %s", (address) => {
    expect(withoutSecrets(address)).toBe(address);
    expect(safeAddress(address)).toEqual({});
  });

  it("replaces the path and what the query says in a trace", () => {
    expect(safeAddress(`${page}?view=1`)).toEqual({
      "url.path": "/api/auth/reset-password/…",
      "url.query": "view=…",
    });
    expect(safeAddress(`/v1/example?token=${secret}&state=a=b?c`)).toEqual({
      "url.query": "token=…&state=…",
    });
    expect(safeAddress(`/v1/example?${secret}`)).toEqual({ "url.query": "…" });
    expect(safeAddress("/v1/example?")).toEqual({});
    expect(safeAddress()).toEqual({});
  });
});
