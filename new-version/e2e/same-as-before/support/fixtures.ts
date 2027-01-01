// The test of this folder: it has a `world`, spoken through the driver of the version that is asked.
import { test as base } from "@playwright/test";
import { VERSION } from "../version.config.ts";
import { oldVersion } from "./old-version.ts";
import type { World } from "./world.ts";

/** One driver for each version. The new one is added here. */
const DRIVERS: Record<string, () => World> = { old: oldVersion };

/** The runner's `test`, with a `world` for each case. */
export const test = base.extend<{ world: World }>({
  // oxlint-disable-next-line no-empty-pattern -- Playwright reads from this pattern what a fixture needs: nothing
  world: async ({}, use) => {
    const driver = DRIVERS[VERSION];
    if (driver === undefined)
      throw new Error(`no driver for the version "${VERSION}"`);
    const world = driver();
    await use(world);
    await world.close();
  },
});

export { expect } from "@playwright/test";
