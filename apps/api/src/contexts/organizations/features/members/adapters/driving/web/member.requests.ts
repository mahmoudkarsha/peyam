import {
  IsBoolean,
  IsIn,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { KeysetPageRequest } from "@/shared/http/page.js";
import { IfGiven, Trimmed } from "@/shared/http/request-fields.js";
import {
  MEMBER_ROLES,
  type MemberRole,
} from "../../../../../shared/member-role.js";
import {
  HANDLE,
  MAX_HANDLE,
  MIN_HANDLE,
} from "../../../../../shared/handle-format.js";

/** Which members somebody wants to see. */
export class MemberListQuery extends KeysetPageRequest {
  @IfGiven()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  query?: string;

  @IfGiven()
  @IsIn(MEMBER_ROLES)
  role?: MemberRole;
}

/** What an owner or admin changes about somebody. */
export class MemberChangesRequest {
  @IfGiven()
  @Trimmed()
  @IsString()
  @MinLength(MIN_HANDLE)
  @MaxLength(MAX_HANDLE)
  @Matches(HANDLE)
  handle?: string;

  @IfGiven()
  @IsIn(MEMBER_ROLES)
  role?: MemberRole;

  @IfGiven()
  @IsBoolean()
  createsGroups?: boolean;
}
