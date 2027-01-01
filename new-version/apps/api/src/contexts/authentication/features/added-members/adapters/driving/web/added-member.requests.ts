import {
  IsBoolean,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@/shared/authentication/login-hooks.js";
import {
  EmailAddress,
  IfGiven,
  TypedName,
} from "@/shared/http/request-fields.js";
import { ADDED_ROLES, type AddedRole } from "../../../domain/added-member.js";

/** Whom an owner or admin adds. */
export class NewMemberRequest {
  @TypedName(80)
  name!: string;

  @EmailAddress()
  email!: string;

  @IsIn(ADDED_ROLES)
  role!: AddedRole;

  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(MAX_PASSWORD_LENGTH)
  temporaryPassword!: string;

  /** As the contract has it. The area `organizations` keeps the handles. */
  @IfGiven()
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  @Matches(/^[\p{L}\p{N}._-]+$/u)
  handle?: string;

  @IfGiven()
  @IsBoolean()
  createsGroups?: boolean;
}
