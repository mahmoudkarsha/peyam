import { IsString, Matches, MaxLength, MinLength } from "class-validator";
import { TypedName } from "@/shared/http/request-fields.js";
import { SLUG } from "@/shared/http/slug.js";

/** What somebody sends to make an organization. */
export class CreateOrganizationRequest {
  @TypedName(120)
  name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  @Matches(SLUG)
  slug!: string;
}
