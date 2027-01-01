// The test of this folder: it has a `world`, spoken through the driver of the version that is asked.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { test as base, type TestInfo } from "@playwright/test";
import { VERSION } from "../version.config.ts";
import { DECIDED, type Decided } from "./new/decided.ts";
import type { World } from "./world.ts";

/** One driver for each version, loaded only when it is asked for: each needs packages that the other one doesn't. */
const DRIVERS: Record<string, () => Promise<World>> = {
  old: async () => (await import("./old-version.ts")).oldVersion(),
  new: async () => (await import("./new-version.ts")).newVersion(),
};

/** The runner's `test`, with a `world` for each case. */
export const test = base.extend<{ world: World }>({
  // oxlint-disable-next-line no-empty-pattern -- Playwright reads from this pattern what a fixture needs: nothing
  world: async ({}, use, testInfo) => {
    const driver = DRIVERS[VERSION];
    if (driver === undefined)
      throw new Error(`no driver for the version "${VERSION}"`);
    const world = await driver();
    await use(world);
    await world.close();
    if (VERSION === "new") expectDecided(testInfo);
  },
});

/**
 * A failure is expected only when the test is in the list, and failed with the error that the list names. So it fails as
 * always with another error, and when the new version can't be reached.
 */
function expectDecided(testInfo: TestInfo): void {
  const { file, title, errors } = testInfo;
  const decided: Decided | undefined =
    DECIDED[basename(file, ".test.ts")]?.[title];
  if (decided === undefined) return;
  if (errors.length === 0)
    throw new Error("no difference any more: take the test out of decided.ts");
  // oxlint-disable-next-line no-control-regex -- the colours of the runner
  const plain = (text = ""): string => text.replaceAll(/\u001B\[\d+m/g, "");
  if (!errors.every(({ message }) => decided.differs.test(plain(message))))
    return;
  const { after } = decided;
  if (
    after !== undefined &&
    !errors.every(({ stack }) => lineBefore(file, stack) === after)
  )
    return;
  testInfo.expectedStatus = "failed";
  const description = `${decided.why} (${decided.where})`;
  testInfo.annotations.push({ type: "decided difference", description });
  process.stdout.write(`  decided difference: ${title}: ${description}\n`);
}

/** The line of the test before the one that an error came from. */
function lineBefore(file: string, stack = ""): string | undefined {
  const at = new RegExp(`${basename(file).replaceAll(".", "\\.")}:(\\d+):`);
  const line = Number(at.exec(stack)?.[1]);
  return readFileSync(file, "utf8").split("\n")[line - 2]?.trim();
}

export { expect } from "@playwright/test";
