import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, it } from "vitest";

const urlOf = (path: string) => new URL(path, import.meta.url).href;

/** Answers one request, which is sent as bytes: a client of Node would have a trace of its own, with the whole address. */
const SERVER = `
import http from "node:http";
import net from "node:net";
const server = http.createServer((request, response) => response.end());
server.listen(0, "127.0.0.1", () => {
  const socket = net.connect(server.address().port, "127.0.0.1", () => {
    const address = "/v1/example?token=" + ["t0ken", "of", "ours"].join("-") + "&state=" + ["st4te", "of", "ours"].join("-") + "&page=back";
    socket.write("GET " + address + " HTTP/1.1\\r\\nHost: a\\r\\nConnection: close\\r\\n\\r\\n");
  });
  socket.resume();
  socket.on("end", () => setTimeout(() => process.exit(0), 2000));
});
`;

/** The traces of the app, as `node --import ./dist/instrumentation.js` makes them, written out instead of sent. */
it(
  "keeps nothing that the query of an address says",
  { timeout: 90_000 },
  async () => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [
        "--import",
        urlOf("../../../test/support/other-process/run-typescript.ts"),
        "--import",
        urlOf("../../instrumentation.ts"),
        "--input-type=module",
        "--eval",
        SERVER,
      ],
      {
        cwd: fileURLToPath(urlOf("../../../")),
        env: {
          // oxlint-disable-next-line node/no-process-env -- it gets the settings of this process
          ...process.env,
          OTEL_SDK_DISABLED: "false",
          OTEL_TRACES_EXPORTER: "console",
          OTEL_METRICS_EXPORTER: "none",
          OTEL_LOGS_EXPORTER: "none",
          OTEL_BSP_SCHEDULE_DELAY: "100",
        },
      },
    );

    expect(stdout).toContain("/v1/example");
    expect(stdout).not.toContain("t0ken-of-ours");
    expect(stdout).not.toContain("st4te-of-ours");
  },
);
