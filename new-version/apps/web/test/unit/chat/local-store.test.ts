import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { localStore } from "../../../src/shared/live/local-store";

describe("the offline store", () => {
  it("keeps per organization, and deletes for another person and at the logout", async () => {
    await localStore.use("ana", "one");
    await localStore.set("outbox/b", 2);
    await localStore.set("outbox/a", 1);
    await localStore.set("cursor", "c");
    expect(await localStore.get("cursor")).toBe("c");
    expect(await localStore.list("outbox/")).toEqual([1, 2]);
    await localStore.delete("cursor");
    expect(await localStore.get("cursor")).toBeUndefined();

    await localStore.use("ana", "two");
    expect(await localStore.list("outbox/")).toEqual([]);
    await localStore.claim("ana");
    await localStore.use("ana", "one");
    expect(await localStore.list("outbox/")).toHaveLength(2);

    await localStore.claim("ben");
    expect(await localStore.list("outbox/")).toEqual([]);
    await localStore.set("cursor", "d");
    await localStore.use("cem", "one");
    await localStore.set("cursor", "e");
    await localStore.wipe();
    expect(await localStore.get("cursor")).toBeUndefined();
    await localStore.set("cursor", "f");
    await localStore.delete("cursor");
    expect(await localStore.list("")).toEqual([]);
  });
});
