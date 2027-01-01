import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from "class-validator";
import { PageRequest } from "@/shared/http/page.js";
import { IfGiven, Trimmed } from "@/shared/http/request-fields.js";
import { MAX_HANDLE, MIN_HANDLE } from "../../../../../shared/handle-format.js";

const MAX_PEOPLE = 100;

/** Left out, or `null` to remove what is there. */
const IfNotNull = () =>
  ValidateIf((_, value: unknown) => value !== undefined && value !== null);

/** Whom somebody looks up. */
export class MemberProfileQuery extends PageRequest {
  @IfGiven()
  @Trimmed()
  @IsString()
  @MinLength(MIN_HANDLE)
  @MaxLength(MAX_HANDLE)
  handle?: string;

  /** `?userId=…&userId=…`. A single one arrives as a text. */
  @IfGiven()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? [value] : value,
  )
  @IsArray()
  @ArrayMaxSize(MAX_PEOPLE)
  @IsUUID(undefined, { each: true })
  userId?: string[];
}

/** What somebody changes about themselves in this organization. */
export class MyMemberProfileRequest {
  @IfNotNull()
  @Trimmed()
  @IsString()
  @MaxLength(280)
  bio?: string | null;

  @IfNotNull()
  @IsUUID()
  pictureFileId?: string | null;
}
