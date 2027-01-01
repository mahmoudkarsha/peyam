import { PinoLogger } from "nestjs-pino";
import { symbols } from "pino";
import { vi } from "vitest";

/** Every line that the app logs while something happens, also those that a server leaves out. Pino writes past `process.stdout`. */
export async function logged(work: () => Promise<unknown>): Promise<string> {
  const { root } = PinoLogger;
  const { level } = root;
  const lines: string[] = [];
  const inner = root as unknown as Record<
    symbol,
    { write: (line: string) => boolean } | undefined
  >;
  const stream = inner[symbols.streamSym];
  if (stream === undefined) throw new Error("Pino has no stream");
  const spy = vi.spyOn(stream, "write").mockImplementation((line) => {
    lines.push(line);
    return true;
  });
  root.level = "trace";
  try {
    await work();
  } finally {
    root.level = level;
    spy.mockRestore();
  }
  return lines.join("");
}
