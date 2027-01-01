import { Transform } from "class-transformer";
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
  MinLength,
} from "class-validator";
import { PageRequest } from "@/shared/http/page.js";
import {
  EmailAddress,
  IfGiven,
  LocaleField,
  TypedName,
} from "@/shared/http/request-fields.js";
import { toTime } from "../../../../../shared/request-times.js";
import { SLUG } from "@/shared/http/slug.js";
import type { Locale } from "@/shared/languages/locale.js";
import type { OwnerAccess } from "../../../domain/owner-access.js";

const LONGEST_NAME = 120;

/** What a super admin sends to make a customer. */
export class CreateCustomerRequest {
  @TypedName(LONGEST_NAME)
  name!: string;

  @TypedName(LONGEST_NAME)
  organizationName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  @Matches(SLUG)
  organizationSlug!: string;

  @TypedName(LONGEST_NAME)
  ownerName!: string;

  @EmailAddress()
  ownerEmail!: string;

  @IfGiven()
  @LocaleField()
  ownerLocale?: Locale;

  @IsIn(["INVITATION", "PASSWORD"])
  access!: OwnerAccess;

  @IfGiven()
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  temporaryPassword?: string;

  @IfGiven()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxOrganizations?: number;

  @IfGiven()
  @IsUUID()
  planId?: string;

  @IfGiven()
  @Transform(toTime)
  @IsDate()
  paidUntil?: Date;
}

/** The name that somebody writes to delete a customer. */
export class DeleteCustomerRequest {
  @IsString()
  @MinLength(1)
  @MaxLength(LONGEST_NAME)
  name!: string;
}

/** What a super admin changes about a customer. */
export class UpdateCustomerRequest {
  @IfGiven()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxOrganizations?: number;

  @IfGiven()
  @IsBoolean()
  loginEnabled?: boolean;

  @IfGiven()
  @IsBoolean()
  registrationEnabled?: boolean;
}

/** The switches for everybody that a super admin changes. */
export class UpdatePlatformSettingsRequest {
  @IfGiven()
  @IsBoolean()
  loginEnabled?: boolean;

  @IfGiven()
  @IsBoolean()
  registrationEnabled?: boolean;
}

/** Which customers somebody looks for. */
export class CustomerListRequest extends PageRequest {
  @IfGiven()
  @IsString()
  @MaxLength(100)
  search?: string;
}
