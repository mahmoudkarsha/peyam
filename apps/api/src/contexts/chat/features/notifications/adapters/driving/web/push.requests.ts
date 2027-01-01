import { Type } from "class-transformer";
import {
  IsIn,
  IsObject,
  IsString,
  Length,
  Matches,
  ValidateNested,
} from "class-validator";
import type { PhonePlatform } from "../../../domain/push-registration.js";

/** What the browser made for this subscription. */
export class BrowserKeysRequest {
  @IsString()
  @Length(1, 200)
  p256dh!: string;

  @IsString()
  @Length(1, 100)
  auth!: string;
}

/** What `PushManager.subscribe` of a browser gives. */
export class NewPushSubscriptionRequest {
  @IsString()
  @Length(1, 2000)
  @Matches(/^https?:\/\//)
  endpoint!: string;

  @IsObject()
  @ValidateNested()
  @Type(() => BrowserKeysRequest)
  keys!: BrowserKeysRequest;
}

/** The token that Firebase gave the app. */
export class NewPushDeviceRequest {
  @IsString()
  @Length(10, 4096)
  token!: string;

  @IsIn(["ANDROID", "IOS"])
  platform!: PhonePlatform;
}
