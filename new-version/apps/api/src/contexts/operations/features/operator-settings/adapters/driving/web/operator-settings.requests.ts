import { Type } from "class-transformer";
import {
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import { IfGiven } from "@/shared/http/request-fields.js";

/** A whole number, or `null` for the default. The use case knows the lowest and highest value. */
const Limit = (): PropertyDecorator => (target, field) => {
  ValidateIf((_, value) => value !== undefined && value !== null)(
    target,
    field,
  );
  IsInt()(target, field);
};

/** The limits that a super admin changes. */
export class UpdatePlatformLimitsRequest {
  @Limit()
  addressRequestsPerMinute?: number | null;
}

/** The password and the second factor of whoever asks. */
export class ConfirmationRequest {
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;

  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}

/** Something that only needs the proof. */
export class ConfirmedRequest {
  @IsObject()
  @ValidateNested()
  @Type(() => ConfirmationRequest)
  confirmation!: ConfirmationRequest;
}

/** A mail server, to be stored or to be tried. */
export class MailSettingsRequest extends ConfirmedRequest {
  @IsString()
  @MaxLength(253)
  @Matches(/^[A-Za-z0-9.:-]+$/)
  host!: string;

  @IsInt()
  @Min(1)
  @Max(65_535)
  port!: number;

  @IfGiven()
  @IsString()
  @IsNotEmpty()
  @MaxLength(320)
  username?: string;

  @IfGiven()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  password?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(320)
  sender!: string;
}
