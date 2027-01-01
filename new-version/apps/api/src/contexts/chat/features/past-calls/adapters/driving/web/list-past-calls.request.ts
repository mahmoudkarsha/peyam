import { Transform } from "class-transformer";
import { IsBoolean, IsOptional } from "class-validator";
import { KeysetPageRequest } from "@/shared/http/page.js";

/** `?missed=true&limit=20&cursor=…` */
export class ListPastCallsRequest extends KeysetPageRequest {
  // A query has only texts. Anything else stays one, and is refused.
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === "true") return true;
    return value === "false" ? false : value;
  })
  @IsBoolean()
  missed?: boolean;
}
