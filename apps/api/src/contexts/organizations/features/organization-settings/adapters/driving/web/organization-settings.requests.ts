import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsDate,
  IsInt,
  isISO8601,
  Max,
  Min,
  ValidateIf,
} from "class-validator";
import { IfGiven } from "@/shared/http/request-fields.js";

const MIB = 1024 * 1024;

/** What an owner changes. */
export class OrganizationSettingsRequest {
  @IfGiven()
  @IsBoolean()
  singleDevice?: boolean;

  @IfGiven()
  @IsInt()
  @Min(MIB)
  @Max(2048 * MIB)
  maxUploadSizeBytes?: number;

  @IfGiven()
  @IsBoolean()
  callsEnabled?: boolean;

  @IfGiven()
  @IsBoolean()
  videoEnabled?: boolean;

  @IfGiven()
  @IsBoolean()
  groupCallsEnabled?: boolean;

  @IfGiven()
  @IsBoolean()
  screenSharingEnabled?: boolean;

  @IfGiven()
  @IsInt()
  @Min(2)
  @Max(200)
  maxCallParticipants?: number;

  @IfGiven()
  @IsBoolean()
  recordingEnabled?: boolean;

  /** `null` keeps recordings for ever. */
  @ValidateIf((_, value: unknown) => value !== undefined && value !== null)
  @IsInt()
  @Min(1)
  @Max(3650)
  recordingRetentionDays?: number | null;

  @IfGiven()
  @IsBoolean()
  secondStepRequired?: boolean;
}

/** Which notice somebody has read. */
export class RecordingNoticeConfirmationRequest {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" && isISO8601(value, { strict: true })
      ? new Date(value)
      : value,
  )
  @IsDate()
  changedAt!: Date;
}
