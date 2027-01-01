import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { CheckFiles } from "../../../application/check-files.service.js";
import { CHECK_FILES, PLACES } from "../../../application/check-queue.js";
import {
  DELETE_CONTENTS,
  StoredContents,
} from "../../../application/stored-contents.js";

/** A large file goes to the scanner for minutes. */
const SLOW_AFTER_SECONDS = 600;

/** Does the jobs of files. Both wait for the storage, so no transaction is open, and a second run does no harm. */
@Injectable()
export class FileJobsConsumer implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly checks: CheckFiles,
    private readonly contents: StoredContents,
  ) {}

  onModuleInit(): void {
    this.jobs.receiveLong(
      CHECK_FILES,
      async ({ subject }) => this.checks.run(subject),
      { concurrency: PLACES, slowAfterSeconds: SLOW_AFTER_SECONDS },
    );
    this.jobs.receiveLong(DELETE_CONTENTS, async ({ subject }) =>
      this.contents.deleteAll(subject),
    );
  }
}
