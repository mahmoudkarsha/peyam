import { Transform } from "class-transformer";
import { IsDate, IsIn, IsOptional, IsUUID, isISO8601 } from "class-validator";
import { KeysetPageRequest } from "@/shared/http/page.js";
import type { RecordingUse } from "../../../application/ports/recording-files.js";
import type { RecordingStatus } from "../../../domain/recording.js";

const ToTime = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" && isISO8601(value, { strict: true })
      ? new Date(value)
      : value,
  );

/** Which recordings an owner wants to see. */
export class ListRecordingsRequest extends KeysetPageRequest {
  @IsOptional()
  @ToTime()
  @IsDate()
  startedFrom?: Date;

  @IsOptional()
  @ToTime()
  @IsDate()
  startedBefore?: Date;

  @IsOptional()
  @IsUUID()
  conversationId?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsIn(["RECORDING", "READY", "FAILED"])
  status?: RecordingStatus;
}

/** Of which recording. */
export class ListRecordingAccessesRequest extends KeysetPageRequest {
  @IsOptional()
  @IsUUID()
  recordingId?: string;
}

/** What a link is for. */
export class NewRecordingLinkRequest {
  @IsIn(["PLAY", "DOWNLOAD"])
  use!: RecordingUse;
}
