import { IsInt, IsString, Max, MaxLength, Min } from "class-validator";
import { PageRequest } from "@/shared/http/page.js";
import { IfGiven, TypedName } from "@/shared/http/request-fields.js";

const LONGEST_REASON = 1000;
/** As when it is made. */
const LONGEST_NAME = 120;

/** Which organizations somebody looks for. */
export class OrganizationListRequest extends PageRequest {
  @IfGiven()
  @IsString()
  @MaxLength(100)
  search?: string;
}

/** What a super admin changes about an organization. */
export class OrganizationChangesRequest {
  @TypedName(LONGEST_NAME)
  name!: string;
}

/** Which users somebody looks for. */
export class UserListRequest extends PageRequest {
  @IfGiven()
  @IsString()
  @MaxLength(320)
  search?: string;
}

/** Why an organization is suspended. */
export class ReasonRequest {
  @TypedName(LONGEST_REASON)
  reason!: string;
}

/** Why and for how long somebody is banned. */
export class BanRequest {
  @IfGiven()
  @TypedName(LONGEST_REASON)
  reason?: string;

  @IfGiven()
  @IsInt()
  @Min(1)
  @Max(315_360_000)
  expiresInSeconds?: number;
}
