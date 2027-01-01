import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import type { LiveTimes } from "@/shared/live/live-times.js";

/** Another copy of the API, in a process of its own. */
export interface SecondCopy {
  readonly address: string;
  /** Everything that it has logged. */
  readonly output: () => string;
  /** Ends it as a server does before a new version, and gives its exit code. */
  readonly stop: () => Promise<number | null>;
  /** Ends it as a power cut does. */
  readonly kill: () => Promise<void>;
}

/** Starts `second-api.ts` on the same database and Redis as this process, with its settings, and waits until it listens. */
export async function startSecondCopy(
  times: LiveTimes,
  settings: Readonly<Record<string, string>> = {},
): Promise<SecondCopy> {
  const running = spawn(
    process.execPath,
    [
      "--import",
      new URL("../other-process/run-typescript.ts", import.meta.url).href,
      fileURLToPath(new URL("second-api.ts", import.meta.url)),
      JSON.stringify(times),
    ],
    {
      // oxlint-disable-next-line node/no-process-env -- it gets the settings of this process
      env: { ...process.env, RUNS_RECEIVERS: "false", ...settings },
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  let output = "";
  const closed = once(running, "close") as Promise<[number | null]>;
  const port = await new Promise<string>((resolve, reject) => {
    const keep = (part: Buffer) => {
      output += part.toString();
      const found = /LISTENING (\d+)/.exec(output)?.[1];
      if (found !== undefined) resolve(found);
    };
    running.stdout.on("data", keep);
    running.stderr.on("data", keep);
    void closed.then(() => {
      reject(new Error(`The second copy didn't start: ${output}`));
    });
  });
  return {
    address: `http://127.0.0.1:${port}`,
    output: () => output,
    stop: async () => {
      running.stdin.write("stop");
      return (await closed)[0];
    },
    kill: async () => {
      running.kill("SIGKILL");
      await closed;
    },
  };
}
