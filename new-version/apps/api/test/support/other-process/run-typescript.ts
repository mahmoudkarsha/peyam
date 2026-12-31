import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { transformSync } from "@swc/core";

/*
 * Lets Node run the app's TypeScript as it is, for a second process in tests: `node --import <this file> src/main.ts`. Node itself can't read
 * decorators. Vitest does the same for the first process, also with swc.
 */

const source = new URL("../../../src/", import.meta.url).href;
const isOurs = (url: string) => !url.includes("/node_modules/");

/** The file behind a name with `.js`: ours are TypeScript. */
function typescriptFor(url: string): string | undefined {
  const file = url.replace(/\.js$/, ".ts");
  return file !== url && existsSync(fileURLToPath(file)) ? file : undefined;
}

function ownFile(name: string, from: string | undefined): string | undefined {
  if (name.startsWith("@/"))
    return typescriptFor(new URL(name.slice(2), source).href);
  return name.startsWith(".") && from !== undefined && isOurs(from)
    ? typescriptFor(new URL(name, from).href)
    : undefined;
}

registerHooks({
  resolve(name, context, next) {
    const url = ownFile(name, context.parentURL);
    return url === undefined
      ? next(name, context)
      : { url, format: "module", shortCircuit: true };
  },
  load(url, context, next) {
    if (!url.endsWith(".ts") || !isOurs(url)) return next(url, context);
    const filename = fileURLToPath(url);
    const { code } = transformSync(readFileSync(filename, "utf8"), {
      filename,
      sourceMaps: "inline",
      module: { type: "es6" },
      jsc: {
        target: "es2023",
        parser: { syntax: "typescript", decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
      },
    });
    return { format: "module", source: code, shortCircuit: true };
  },
});
