import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** The queue has no job with this ID. */
export class UnknownJobError extends DomainError {
  constructor() {
    super(ErrorCode.JOB_NOT_FOUND, "There is no such job.");
  }
}

/** It waits, runs or succeeded. */
export class JobNotFailedError extends DomainError {
  constructor() {
    super(ErrorCode.JOB_NOT_FAILED, "Only a failed job can be tried again.");
  }
}
