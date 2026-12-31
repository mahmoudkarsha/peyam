import { MikroORM } from "@mikro-orm/postgresql";
import type { Pool } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { AUTH_POOL, LIBRARY_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../support/app.js";

// Before the app is imported: it reads its settings then.
vi.hoisted(() => {
  vi.stubEnv("DATABASE_POOL_SIZE", "3");
  vi.stubEnv("LOGIN_POOL_SIZE", "2");
});

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterAll(async () => test.app.close());

it("opens no more connections than the settings say", async () => {
  const connection = test.app.get(MikroORM).em.getConnection();
  const own = await connection.getNativeClient();
  const ofLogin = [AUTH_POOL, LIBRARY_POOL].map((token) =>
    test.app.get<Pool>(token),
  );

  expect(own.options.max).toBe(3);
  expect(ofLogin.map(({ options }) => options.max)).toEqual([2, 2]);
});
