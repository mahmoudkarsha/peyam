import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";

const pathOf = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const CONTRACT = pathOf("../../../../../contracts/openapi.yaml");

/** Runs Schemathesis with uvx, and gives its exit code and what it wrote. */
async function runSchemathesis(url: string, session: string) {
  const config = ["--config-file", pathOf("schemathesis.toml")];
  const run = ["run", CONTRACT, "--url", url];
  const tool = spawn("uvx", ["schemathesis==4.36.5", ...config, ...run], {
    // oxlint-disable-next-line node/no-process-env -- the tool needs PATH, and gets the test's settings
    env: { ...process.env, SESSION: session, PYTHONUTF8: "1", NO_COLOR: "1" },
  });
  let output = "";
  const keep = (part: Buffer) => {
    output += part.toString();
  };
  tool.stdout.on("data", keep);
  tool.stderr.on("data", keep);
  const code = await new Promise((resolve, reject) => {
    tool.on("error", reject).on("close", resolve);
  });
  return { code, output };
}

let running: TestApp;
beforeAll(async () => {
  running = await startApp();
  await running.app.listen(0, "127.0.0.1"); // a free port
});
afterAll(() => running.app.close());

it("answers as the contract says", { timeout: 300_000 }, async () => {
  const { session } = await running.person("admin");
  const url = await running.app.getUrl();

  const { code, output } = await runSchemathesis(url, session);

  expect(code, output).toBe(0);
});
