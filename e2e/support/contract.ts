import { readFileSync } from "node:fs";
import { parse } from "yaml";

const CONTRACT = new URL("../../contracts/openapi.yaml", import.meta.url);
const METHODS = ["get", "post", "put", "patch", "delete"];

/** One thing that the contract lets somebody ask. */
export interface Operation {
  method: string;
  /** With the names of its parameters: `/v1/recordings/{recordingId}`. */
  path: string;
}

/** Everything that stands in the contract, in its order. */
export function operationsInContract(): Operation[] {
  const { paths } = read(CONTRACT) as {
    paths: Record<string, { $ref: string }>;
  };
  return Object.entries(paths).flatMap(([path, { $ref }]) =>
    methodsIn($ref).map((method) => ({ method: method.toUpperCase(), path })),
  );
}

/** The methods of a path, which stands in a file of its own: `paths/calls.yaml#/call`. */
function methodsIn(reference: string): string[] {
  const [file = "", name = ""] = reference.split("#/");
  const all = read(new URL(file, CONTRACT)) as Record<string, object>;
  const found = Object.keys(all[name] ?? {}).filter((key) =>
    METHODS.includes(key),
  );
  if (found.length === 0) throw new Error(`nothing to ask in ${reference}`);
  return found;
}

const read = (file: URL): unknown => parse(readFileSync(file, "utf8"));
