import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import {
  formOf,
  operationsOfContract,
  routesOf,
  writtenOperations,
} from "./contract.js";
import { NOT_BUILT_YET } from "./not-built-yet.js";

let test: TestApp;
let routes: Set<string>;
beforeAll(async () => {
  test = await startApp();
  routes = routesOf(test.app);
});
afterAll(async () => test.app.close());

const contract = operationsOfContract();

it("has every operation of the contract", () => {
  const missing = contract.filter(
    ({ method, address }) => !routes.has(formOf(method, address)),
  );

  expect(contract.length).toBeGreaterThan(30);
  expect(missing.map(({ id }) => id)).toEqual([]);
});

it("answers nothing that the contract doesn't have", () => {
  const known = new Set(
    contract.map(({ method, address }) => formOf(method, address)),
  );

  expect([...routes].filter((route) => !known.has(route))).toEqual([]);
});

it("lists only operations as not built that really aren't", () => {
  const left = writtenOperations()
    .filter(({ method, address }) => !routes.has(formOf(method, address)))
    .map(({ id }) => id);

  expect([...NOT_BUILT_YET].sort()).toEqual(left.sort());
});
