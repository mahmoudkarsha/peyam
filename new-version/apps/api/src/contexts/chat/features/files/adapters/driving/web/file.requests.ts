import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import {
  PHOTO_SIZES,
  type PhotoSize,
} from "@/shared/file-storage/photos/clean-photo.js";
import { IfGiven } from "@/shared/http/request-fields.js";

/** The largest limit that a server can have: 2 GiB. */
const MAX_BYTES = 2_147_483_648;

/** A large file that will be sent straight to the storage. */
export class NewFileUploadRequest {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  contentType!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_BYTES)
  sizeBytes!: number;
}

/** Which size of a photo somebody wants. */
export class FileContentQuery {
  @IfGiven()
  @IsIn(Object.keys(PHOTO_SIZES))
  size?: PhotoSize;
}
