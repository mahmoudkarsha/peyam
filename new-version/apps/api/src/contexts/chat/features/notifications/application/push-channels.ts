import { Injectable } from "@nestjs/common";
import type { PushPlatform } from "../domain/push-registration.js";
import {
  BrowserPush,
  PhonePush,
  type PushChannel,
} from "./ports/push-channel.js";

/** The ways to browsers and phones, and which of them this server has. */
@Injectable()
export class PushChannels {
  constructor(
    private readonly browsers: BrowserPush,
    private readonly phones: PhonePush,
  ) {}

  of(platform: PushPlatform): PushChannel {
    return platform === "WEB" ? this.browsers : this.phones;
  }

  get hasPhones(): boolean {
    return this.phones.isOn;
  }

  /** What can be reached. Empty when this server sends no notifications. */
  get platforms(): readonly PushPlatform[] {
    return [
      ...(this.browsers.isOn ? (["WEB"] as const) : []),
      ...this.phonePlatforms,
    ];
  }

  get phonePlatforms(): readonly PushPlatform[] {
    return this.phones.isOn ? ["ANDROID", "IOS"] : [];
  }
}
