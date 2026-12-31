// The test of this folder: it has a `world`, spoken through the driver of the version that is asked.
import { test as base } from "@playwright/test";
import { oldVersion } from "./old-version.ts";
import type { World } from "./world.ts";

/** One driver for each version. The new one is added here. */
const DRIVERS: Record<string, () => World> = { old: oldVersion };

/** The runner's `test`, with a `world` for each case. */
export const test = base.extend<{ world: World }>({
  world: async ({}, use) => {
    const name = process.env["E2E_VERSION"] ?? "old";
    const driver = DRIVERS[name];
    if (driver === undefined) throw new Error(`no driver for the version "${name}"`);
    const world = driver();
    await use(world);
    await world.close();
  },
});

export { expect } from "@playwright/test";
