import { describe, expect, it } from "vitest";
import { actingAs, rememberCaller, requestContext } from "./security-events.js";

describe("actingAs", () => {
  it("says who acts while the work goes on, and nobody afterwards", async () => {
    const caller = { organizationId: "o-1", userId: "u-1" };

    const seen = await actingAs(caller, async () => {
      await Promise.resolve();
      return requestContext();
    });

    expect(seen).toEqual(caller);
    expect(requestContext()).toBeUndefined();
  });

  it("keeps two that work at once apart", async () => {
    const work = async (id: string) =>
      actingAs({ userId: id }, async () => {
        rememberCaller({ organizationId: `o-${id}` });
        await new Promise(setImmediate);
        return requestContext();
      });

    expect(await Promise.all([work("1"), work("2")])).toEqual([
      { userId: "1", organizationId: "o-1" },
      { userId: "2", organizationId: "o-2" },
    ]);
  });
});
