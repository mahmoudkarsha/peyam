import { build } from "esbuild";
import { fileURLToPath } from "node:url";

/** The minified code that an app with these imports gets from this package, without React and TanStack Query. */
export async function bundle(code: string): Promise<string> {
  const { outputFiles } = await build({
    stdin: {
      contents: code,
      resolveDir: fileURLToPath(new URL(".", import.meta.url)),
      loader: "ts",
    },
    bundle: true,
    minify: true,
    format: "esm",
    external: ["react", "@tanstack/react-query"],
    write: false,
  });
  return outputFiles.map(({ text }) => text).join("");
}
