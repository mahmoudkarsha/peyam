import { IsIn, IsString, Matches, MaxLength, MinLength } from "class-validator";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@/shared/authentication/login-hooks.js";
import {
  EmailAddress,
  IfGiven,
  LocaleField,
  TypedName,
} from "@/shared/http/request-fields.js";
import type { Locale } from "@/shared/languages/locale.js";
import {
  INVITED_ROLES,
  type InvitedRole,
} from "../../../domain/organization-invitation.js";

/** Whom an owner or admin invites. */
export class NewOrganizationInvitationRequest {
  @EmailAddress()
  email!: string;

  @IsIn(INVITED_ROLES)
  role!: InvitedRole;

  @IfGiven()
  @LocaleField()
  locale?: Locale;
}

/** What the holder of a link sends. It is in the body, because addresses are logged. */
export class InvitationTokenRequest {
  @IsString()
  @MaxLength(200)
  @Matches(/^[\w-]+$/)
  token!: string;
}

/** Somebody who makes an account with the link. */
export class InvitedSignUpRequest extends InvitationTokenRequest {
  @TypedName(80)
  name!: string;

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(MAX_PASSWORD_LENGTH)
  password!: string;

  @IfGiven()
  @LocaleField()
  locale?: Locale;
}
