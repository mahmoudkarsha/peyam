import type { Readable } from "node:stream";
import {
  FileScanner,
  type ScanResult,
} from "../file-storage/check/file-scanner.js";

/** The harmless text that every virus scanner reports, in two parts so scanners leave this file alone. */
const EICAR = [
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$",
  "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*",
].join("");

/**
 * For developers' computers and tests (`FILE_SCAN=test`): it finds only the EICAR test text, and calls everything
 * else clean. The Compose files for servers always say `FILE_SCAN: clamav`.
 */
export class TestScanner extends FileScanner {
  async scan(body: Readable): Promise<ScanResult> {
    let end = "";
    for await (const part of body as AsyncIterable<Buffer>) {
      const text = end + part.toString("latin1");
      if (text.includes(EICAR))
        return { isClean: false, virus: "Eicar-Test-Signature" };
      end = text.slice(-EICAR.length);
    }
    return { isClean: true };
  }

  signaturesFrom(): Promise<Date> {
    return Promise.resolve(new Date());
  }
}
