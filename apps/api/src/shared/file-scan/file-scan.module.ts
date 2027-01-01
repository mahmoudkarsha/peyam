import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { FileScanner } from "../file-storage/check/file-scanner.js";
import { ClamavScanner } from "./clamav-scanner.js";
import { TestScanner } from "./test-scanner.js";

/** Looks for viruses in uploaded files (`file-scan: clamav`). `FILE_SCAN=test` is for developers' computers and tests (DEP-SCAN-05). */
@Global()
@Module({
  providers: [
    {
      provide: FileScanner,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        config.get("FILE_SCAN", { infer: true }) === "test"
          ? new TestScanner()
          : new ClamavScanner({
              host: config.get("CLAMAV_HOST", { infer: true }),
              port: config.get("CLAMAV_PORT", { infer: true }),
            }),
    },
  ],
  exports: [FileScanner],
})
export class FileScanModule {}
