import type { Readable } from "node:stream";

/** `virus` is the scanner's name for what it found. */
export type ScanResult =
  | { readonly isClean: true }
  | { readonly isClean: false; readonly virus: string };

/** Looks for viruses in a file (`file-scan:` in project.yml). */
export abstract class FileScanner {
  /**
   * @throws Error when the file could not be checked: the scanner is down, busy or refused it. It never says
   * "clean" about a file it didn't read to the end (DEP-SCAN-03).
   */
  abstract scan(body: Readable): Promise<ScanResult>;
  /**
   * The date of what it knows about viruses. When that is a week old, updating it has stopped (DEP-CLAMAV-05).
   *
   * @throws Error when the scanner is down.
   */
  abstract signaturesFrom(): Promise<Date>;
}
