import { bundle, createConfig } from "@redocly/openapi-core";
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { generate } from "orval";
import ts from "typescript";
import { afterAll, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../../../", import.meta.url));
// Inside the package, so that the copy finds the same libraries.
const work = `${root}node_modules/.rename-test`;

/** Generates the client from a copy of the contract, and type-checks a piece of an app against it. */
async function typeCheck(
  name: string,
  rename: [from: string, to: string] | undefined,
) {
  const folder = `${work}/${name}`;
  await cp(`${root}../../contracts`, `${folder}/contracts`, {
    recursive: true,
  });
  if (rename) {
    const file = `${folder}/contracts/schemas/organizations.yaml`;
    const text = await readFile(file, "utf8");
    await writeFile(file, text.replaceAll(...rename));
  }
  const { bundle: bundled } = await bundle({
    ref: `${folder}/contracts/openapi.yaml`,
    config: await createConfig({}),
  });
  await generate({
    input: { target: bundled.parsed as Record<string, unknown> },
    output: {
      target: `${folder}/api.ts`,
      client: "react-query",
      httpClient: "fetch",
      override: {
        mutator: { path: `${root}src/api-fetch.ts`, name: "apiFetch" },
        fetch: { includeHttpResponseReturnType: false },
      },
    },
  });
  await writeFile(
    `${folder}/app.ts`,
    `import { createOrganization } from "./api";\nexport const made = async () => (await createOrganization({ name: "A", slug: "a1" })).createdAt.length;\n`,
  );
  const program = ts.createProgram([`${folder}/app.ts`], {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    allowImportingTsExtensions: true,
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.Preserve,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    types: [],
  });
  return ts
    .getPreEmitDiagnostics(program)
    .map(({ messageText }) =>
      ts.flattenDiagnosticMessageText(messageText, "\n"),
    );
}

describe("a renamed field in the contract", () => {
  afterAll(() => rm(work, { recursive: true, force: true }));

  it(
    "breaks the build of an app that reads it",
    { timeout: 300_000 },
    async () => {
      await expect(typeCheck("same", undefined)).resolves.toEqual([]);
      await expect(
        typeCheck("renamed", ["createdAt", "madeAt"]),
      ).resolves.toEqual([
        expect.stringContaining("Property 'createdAt' does not exist"),
      ]);
    },
  );
});
