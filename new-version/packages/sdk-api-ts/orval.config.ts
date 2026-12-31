import { bundle, createConfig } from "@redocly/openapi-core";
import { fileURLToPath } from "node:url";
import { defineConfig } from "orval";

// The contract is split into many files. orval names what it finds in other files with a hash
// (`ErrorCode4b96100`), so they are put together first. Only files are read: generating needs no network.
const { bundle: bundled } = await bundle({
  ref: fileURLToPath(new URL("../../contracts/openapi.yaml", import.meta.url)),
  config: await createConfig({}),
});
const whole = bundled.parsed as Record<string, unknown> & {
  paths: Record<string, Record<string, unknown>>;
};
// What only another server calls, such as the media server, is no part of the client.
const contract = {
  ...whole,
  paths: Object.fromEntries(
    Object.entries(whole.paths).map(([address, path]) => [
      address,
      Object.fromEntries(
        Object.entries(path).filter(([, each]) => !isNotForClients(each)),
      ),
    ]),
  ),
};

function isNotForClients(operation: unknown): boolean {
  return (
    typeof operation === "object" &&
    operation !== null &&
    "x-no-client" in operation
  );
}

const output = {
  client: "react-query",
  httpClient: "fetch",
  override: {
    mutator: { path: "./src/api-fetch.ts", name: "apiFetch" },
    fetch: { includeHttpResponseReturnType: false },
  },
} as const;

export default defineConfig({
  api: {
    input: { target: contract },
    output: {
      ...output,
      target: "./src/generated/api.ts",
      mock: true,
      clean: true,
    },
  },
  // The API's checks, for forms (API-GEN-06).
  apiSchemas: {
    input: { target: contract },
    output: { target: "./src/generated/api.zod.ts", client: "zod" },
  },
});
