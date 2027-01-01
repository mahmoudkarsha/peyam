import { Transform, Type } from "class-transformer";
import {
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { KeysetPageRequest } from "@/shared/http/page.js";
import { IfGiven } from "@/shared/http/request-fields.js";
import { toTime } from "../../../../../shared/request-times.js";
import { SUBSCRIPTION_FILTERS } from "../../../application/ports/subscription-book.js";
import { RealDay } from "./real-day.js";
import {
  CURRENCY,
  ExtraLimitsRequest,
  HIGHEST_AMOUNT,
} from "./plan.requests.js";

const LONGEST_NOTE = 500;
const MOST_MONTHS = 36;

/** Which subscriptions somebody looks for. */
export class SubscriptionListRequest extends KeysetPageRequest {
  @IfGiven()
  @IsIn(SUBSCRIPTION_FILTERS)
  filter?: (typeof SUBSCRIPTION_FILTERS)[number];
}

/** What changes about the plan of one customer. */
export class UpdateSubscriptionRequest {
  @IfGiven()
  @IsUUID()
  planId?: string;

  @IfGiven()
  @Transform(toTime)
  @IsDate()
  paidUntil?: Date;

  @IfGiven()
  @IsBoolean()
  isCancelled?: boolean;

  @IfGiven()
  @ValidateNested()
  @Type(() => ExtraLimitsRequest)
  extraLimits?: ExtraLimitsRequest;

  @IfGiven()
  @IsString()
  @MaxLength(LONGEST_NOTE)
  note?: string;
}

/** Which payments somebody looks for. */
export class PaymentListRequest extends KeysetPageRequest {
  @IfGiven()
  @IsUUID()
  customerId?: string;
}

/** Why a payment is taken back. */
export class CancelPaymentRequest {
  @IfGiven()
  @IsString()
  @MaxLength(LONGEST_NOTE)
  reason?: string;
}

/** Money that arrived. */
export class RecordPaymentRequest {
  @IsUUID()
  customerId!: string;

  @IfGiven()
  @IsUUID()
  planId?: string;

  @IsInt()
  @Min(1)
  @Max(MOST_MONTHS)
  months!: number;

  @IsInt()
  @Min(0)
  @Max(HIGHEST_AMOUNT)
  amountMinor!: number;

  @IsString()
  @Matches(CURRENCY)
  currency!: string;

  @RealDay()
  receivedOn!: string;

  @IfGiven()
  @IsString()
  @MaxLength(LONGEST_NOTE)
  note?: string;
}
