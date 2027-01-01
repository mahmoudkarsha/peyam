import { execFileSync, spawnSync } from "node:child_process";
import { containerOf } from "../stack.config.ts";

/** Runs a command in the container of a service, and gives what it prints. */
export const runIn = (service: string, ...command: string[]): string =>
  execFileSync("docker", ["exec", containerOf(service), ...command], {
    encoding: "utf8",
  });

/** Whether a container gets a connection to a port of another one. */
export function reaches(from: string, host: string, port: number): boolean {
  const knock = ["nc", "-z", "-w", "3", host, String(port)];
  const args = ["exec", containerOf(from), ...knock];
  return spawnSync("docker", args).status === 0;
}
