import type { AddressInfo } from "node:net";
import { LiveTimes } from "@/shared/live/live-times.js";
import { type Fake, type TestApp, startApp } from "../app.js";
import { ExampleAreaModule } from "../example-area/index.js";

/** So quick that a test doesn't wait for a minute. */
export const QUICK: LiveTimes = {
  beatMs: 500,
  aliveMs: 2000,
  checkMs: 500,
  answerMs: 5000,
};

/** An app that clients can connect to. */
export interface LiveApp extends TestApp {
  /** `http://127.0.0.1:54321` */
  readonly address: string;
}

/** Starts the app with the example area, and listens. Without `receives` it does no jobs, so that a test sees what happens before them. */
export async function startLiveApp(
  times?: LiveTimes,
  fakes: readonly Fake[] = [],
  receives = true,
): Promise<LiveApp> {
  const test = await startApp({
    receives,
    imports: [ExampleAreaModule],
    fakes: [
      ...fakes,
      ...(times === undefined ? [] : [{ of: LiveTimes, value: times }]),
    ],
  });
  await test.app.listen(0, "127.0.0.1");
  const { port } = test.app.getHttpServer().address() as AddressInfo;
  return { ...test, address: `http://127.0.0.1:${port}` };
}
