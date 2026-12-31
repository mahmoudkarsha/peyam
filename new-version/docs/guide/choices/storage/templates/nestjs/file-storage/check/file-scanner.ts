import type { Readable } from "node:stream";

/** `virus` is the scanner's name for what it found. */
export type ScanResult = { isClean: true } | { isClean: false; virus: string };

/** Looks for viruses in a file (`file-scan:` in project.yml). */
export abstract class FileScanner {
  /**
   * @throws Error when the file could not be checked: the scanner is down, busy or refused it. It never says
   * "clean" about a file it didn't read to the end (DEP-SCAN-03).
   */
  abstract scan(body: Readable): Promise<ScanResult>;
}
