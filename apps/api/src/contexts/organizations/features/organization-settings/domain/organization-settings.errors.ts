import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** The server takes no files as large as this. How large they may be isn't said: that is for whoever runs the server. */
export class UploadLimitTooHighError extends DomainError {
  constructor() {
    super(
      ErrorCode.ORGANIZATION_UPLOAD_LIMIT_TOO_HIGH,
      "The server takes no files as large as this.",
    );
  }
}

/** Recording can't be switched on: the server has no recorder. */
export class NoRecorderError extends DomainError {
  constructor() {
    super(
      ErrorCode.RECORDING_UNAVAILABLE,
      "Recording can't be switched on, because the server has no recorder.",
    );
  }
}

/** Recording can't be switched on: the plan doesn't have it. */
export class FeatureNotInPlanError extends DomainError {
  constructor() {
    super(
      ErrorCode.FEATURE_NOT_IN_PLAN,
      "The plan doesn't include the recording of calls.",
    );
  }
}
