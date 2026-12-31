import { describe, expect, it } from "vitest";
import { inOurForm } from "./in-our-form.js";

describe("inOurForm", () => {
  it("changes nothing about an answer that is no refusal", async () => {
    const answer = new Response("{}", { status: 200 });
    await expect(inOurForm(answer)).resolves.toBe(answer);
  });

  it("keeps the code of a refusal", async () => {
    const said = { code: "INVALID_TOKEN", message: "Invalid token" };
    const answer = await inOurForm(Response.json(said, { status: 400 }));
    expect(answer.headers.get("content-type")).toBe("application/problem+json");
    await expect(answer.json()).resolves.toMatchObject({
      code: "INVALID_TOKEN",
      title: "Invalid token",
      status: 400,
    });
  });

  it("says how long to wait", async () => {
    const headers = { "x-retry-after": "42" };
    const answer = await inOurForm(new Response("", { status: 429, headers }));
    expect(answer.headers.get("retry-after")).toBe("42");
    await expect(answer.json()).resolves.toMatchObject({
      code: "RATE_LIMITED",
    });
  });

  it("knows a time to wait also when the library doesn't say one", async () => {
    const said = { code: "TOO_MANY_ATTEMPTS" };
    const answer = await inOurForm(Response.json(said, { status: 429 }));
    expect(answer.headers.get("retry-after")).toBe("60");
    await expect(answer.json()).resolves.toMatchObject({
      code: "RATE_LIMITED",
    });
  });

  it.each([
    [404, "NOT_FOUND"],
    [500, "INTERNAL_ERROR"],
    [401, "UNAUTHENTICATED"],
  ])("gives a %i without a code the code %s", async (status, code) => {
    const answer = await inOurForm(new Response(null, { status }));
    await expect(answer.json()).resolves.toMatchObject({ code });
  });
});
