import { once } from "node:events";
import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { type INestApplication, Logger } from "@nestjs/common";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { RunningJobs } from "@/shared/running/jobs/running-jobs.js";
import { OverloadWatcher } from "@/shared/running/overload/overload-watcher.js";
import { RequestGate } from "@/shared/running/requests/request-gate.js";
import { readRunningSettings } from "@/shared/running/running-settings.js";
import { RunningTasks } from "@/shared/running/running-tasks.js";
import { StopSignal } from "@/shared/running/stopping/stop-signal.js";
import { AppStopper } from "@/shared/running/stopping/app-stopper.js";

/** Background work takes its time on a busy computer. */
const SOON = { timeout: 10_000 };

/** The parts of a running app, around a server whose answers wait until the test sends them. */
describe("a running app", () => {
  let server: Server;
  let gate: RequestGate;
  let stopper: AppStopper;
  let stopSignal: StopSignal;
  let address: string;
  let waiting: ServerResponse[];

  beforeAll(() => {
    Logger.overrideLogger(false);
  });
  beforeEach(async () => {
    const settings = readRunningSettings({
      OVERLOAD_OPEN_REQUESTS: "1",
      STOP_TIMEOUT_SECONDS: "0.3",
      CORS_ORIGINS: "http://web.test",
    });
    const tasks = new RunningTasks();
    const watcher = new OverloadWatcher(settings, tasks);
    const jobs = new RunningJobs(settings, tasks);
    gate = new RequestGate(settings, tasks, watcher);
    stopSignal = new StopSignal();
    stopper = new AppStopper(settings, {
      tasks,
      watcher,
      jobs,
      gate,
      stopSignal,
    });
    waiting = [];
    server = createServer((_request, response) => {
      waiting.push(response);
    });
    gate.install(server);
    watcher.start({
      pauseJobs: () => {
        jobs.pause();
      },
      resumeJobs: () => {
        jobs.resume();
      },
      restart: vi.fn(),
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(() => {
    server.closeAllConnections();
    server.close();
    vi.restoreAllMocks();
  });

  const theFirstWaits = () =>
    vi.waitFor(() => {
      expect(waiting).toHaveLength(1);
    }, SOON);

  it("refuses the request that is one too many, so that a web app can read it", async () => {
    const first = fetch(`${address}/v1/audit-log-entries`);
    await theFirstWaits();

    const second = await fetch(`${address}/v1/audit-log-entries?q=private`, {
      headers: { Origin: "http://web.test" },
    });

    expect(second.status).toBe(503);
    expect(second.headers.get("Retry-After")).toBe("10");
    expect(second.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://web.test",
    );
    expect(await second.json()).toMatchObject({
      code: "OVERLOADED",
      instance: "/v1/audit-log-entries",
    });
    waiting[0]?.end("done");
    expect((await first).status).toBe(200);
  });

  it("tells work without an end that it stops, before it waits for what is open", async () => {
    vi.spyOn(process, "exit").mockReturnValue(undefined as never);
    const first = fetch(`${address}/v1/audit-log-entries`);
    await theFirstWaits();
    expect(stopSignal.signal.aborted).toBe(false);

    const stopped = stopper.stop(
      { close: () => Promise.resolve() } as unknown as INestApplication,
      0,
    );

    expect(stopSignal.signal.aborted).toBe(true);
    waiting[0]?.end("done");
    expect((await first).status).toBe(200);
    await stopped;
  });

  it("finishes what is open when it stops, and ends what takes too long", async () => {
    const exit = vi.spyOn(process, "exit").mockReturnValue(undefined as never);
    const close = vi.fn(() => Promise.resolve());
    const first = fetch(`${address}/v1/audit-log-entries`);
    await theFirstWaits();

    await stopper.stop({ close } as unknown as INestApplication, 0);

    expect((await first).status).toBe(500);
    expect(close).toHaveBeenCalledOnce();
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });
});
