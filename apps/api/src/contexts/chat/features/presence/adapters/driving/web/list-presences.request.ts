import { Transform } from "class-transformer";
import { ArrayMaxSize, IsArray, IsUUID } from "class-validator";

/** The most people in one question. */
const MAX_PEOPLE = 100;

/** `?userId=…&userId=…` */
export class ListPresencesRequest {
  // One of them alone arrives as a text.
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? [value] : value,
  )
  @IsArray()
  @ArrayMaxSize(MAX_PEOPLE)
  @IsUUID(undefined, { each: true })
  userId!: string[];
}
