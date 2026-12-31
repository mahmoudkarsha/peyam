import { setupServer } from "msw/node";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { listCustomers } from "../../../src";
import { getListCustomersMockHandler } from "../../../src/mocks";

// As the apps' tests do it: MSW listens before the first request, and no API runs.
const server = setupServer(
  getListCustomersMockHandler({ items: [], nextCursor: "mock" }),
);

beforeAll(() => {
  Object.assign(globalThis, {
    window: { __CONFIG__: { apiUrl: "http://api.test" } },
  });
  server.listen();
});
afterAll(() => {
  server.close();
});

describe("the MSW handlers", () => {
  it("answer the generated client", async () => {
    await expect(listCustomers()).resolves.toEqual({
      items: [],
      nextCursor: "mock",
    });
  });
});
