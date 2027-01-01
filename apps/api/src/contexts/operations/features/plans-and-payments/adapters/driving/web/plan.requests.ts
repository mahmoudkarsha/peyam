import { Type } from "class-transformer";
import {
  Equals,
  IsBoolean,
  IsDefined,
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import { ChangeVersion } from "@/shared/http/change-version.js";
import { IfGiven, TypedName } from "@/shared/http/request-fields.js";

const LONGEST_NAME = 60;
const LONGEST_DESCRIPTION = 300;
const MOST_MEMBERS = 1_000_000;
const MOST_BYTES = 1e15;
const MOST_TRIAL_DAYS = 365;

/** The highest amount of money, in the smallest unit. */
export const HIGHEST_AMOUNT = 1e12;
/** ISO 4217. */
export const CURRENCY = /^[A-Z]{3}$/;

/** Something that can be taken away with `null`. */
const IfAny = () =>
  ValidateIf((_, value: unknown) => value !== undefined && value !== null);
/** A limit that has to be sent, and is unlimited with `null`. */
const UnlessUnlimited = () => ValidateIf((_, value: unknown) => value !== null);

/** What is shown for one month. */
export class PriceRequest {
  @IsInt()
  @Min(0)
  @Max(HIGHEST_AMOUNT)
  amountMinor!: number;

  @IsString()
  @Matches(CURRENCY)
  currency!: string;
}

/** All limits of a plan. */
export class PlanLimitsRequest {
  @UnlessUnlimited()
  @IsInt()
  @Min(1)
  @Max(MOST_MEMBERS)
  members!: number | null;

  @UnlessUnlimited()
  @IsInt()
  @Min(1)
  @Max(MOST_BYTES)
  storageBytes!: number | null;

  @IsBoolean()
  recording!: boolean;
}

/** The limits that one customer has instead of those of the plan. */
export class ExtraLimitsRequest {
  @IfAny()
  @IsInt()
  @Min(1)
  @Max(MOST_MEMBERS)
  members?: number | null;

  @IfAny()
  @IsInt()
  @Min(1)
  @Max(MOST_BYTES)
  storageBytes?: number | null;

  @IfGiven()
  @IsBoolean()
  recording?: boolean;
}

/** A new plan. */
export class CreatePlanRequest {
  @TypedName(LONGEST_NAME)
  name!: string;

  @IfGiven()
  @IsString()
  @MaxLength(LONGEST_DESCRIPTION)
  description?: string;

  @IfGiven()
  @ValidateNested()
  @Type(() => PriceRequest)
  price?: PriceRequest;

  @IsInt()
  @Min(0)
  @Max(MOST_TRIAL_DAYS)
  trialDays!: number;

  @IsDefined()
  @ValidateNested()
  @Type(() => PlanLimitsRequest)
  limits!: PlanLimitsRequest;

  @IsBoolean()
  isVisible!: boolean;
}

/** What changes about a plan. */
export class UpdatePlanRequest {
  @ChangeVersion()
  version!: number;

  @IfGiven()
  @TypedName(LONGEST_NAME)
  name?: string;

  @IfAny()
  @IsString()
  @MaxLength(LONGEST_DESCRIPTION)
  description?: string | null;

  @IfAny()
  @ValidateNested()
  @Type(() => PriceRequest)
  price?: PriceRequest | null;

  @IfGiven()
  @IsInt()
  @Min(0)
  @Max(MOST_TRIAL_DAYS)
  trialDays?: number;

  @IfGiven()
  @ValidateNested()
  @Type(() => PlanLimitsRequest)
  limits?: PlanLimitsRequest;

  @IfGiven()
  @IsBoolean()
  isVisible?: boolean;

  /** Another plan becomes the default, and never none. */
  @IfGiven()
  @Equals(true)
  isDefault?: true;
}
