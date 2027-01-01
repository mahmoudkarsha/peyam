import { MikroORM } from "@mikro-orm/postgresql";
import type { Redis } from "ioredis";
import { afterAll, afterEach, beforeAll, describe, it, vi } from "vitest";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";
import { startApp, type TestApp } from "../../support/app.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => test.app.close());

const ready = () => test.stranger().get("/health/ready");

describe("the app is ready", () => {
  it("while the database and the store answer", async () => {
    await ready().expect(200, { status: "UP" });
  });

  it("but not without the database, although it lives", async () => {
    const connection = test.app.get(MikroORM).em.getConnection();
    vi.spyOn(connection, "isConnected").mockResolvedValue(false);

    await ready().expect(503, { status: "DOWN" });
    await test.stranger().get("/health/live").expect(200, { status: "UP" });
  });

  it("but not without the store", async () => {
    const store = test.app.get<Redis>(MEMORY_STORE);
    vi.spyOn(store, "ping").mockRejectedValue(new Error("gone"));

    await ready().expect(503, { status: "DOWN" });
  });
});
