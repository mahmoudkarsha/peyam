import {
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import {
  EmailAddress,
  IfGiven,
  LocaleField,
} from "@/shared/http/request-fields.js";
import type { Locale } from "@/shared/languages/locale.js";

/** What a super admin sends to invite somebody. */
export class NewAccountInvitationRequest {
  @EmailAddress()
  email!: string;

  @IfGiven()
  @LocaleField()
  locale?: Locale;

  @IfGiven()
  @IsInt()
  @Min(1)
  @Max(90)
  expiresInDays?: number;
}

/** What a sign-up form asks with. */
export class RegistrationQuery {
  @IfGiven()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  inviteToken?: string;
}
