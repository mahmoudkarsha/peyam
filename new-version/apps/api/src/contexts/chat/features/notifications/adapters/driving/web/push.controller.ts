import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { AllowWhenSuspended } from "@/shared/authentication/marks.js";
import { AnyUser } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { IdParam } from "@/shared/http/request-values.js";
import {
  PushRegistrationService,
  type PushSettings,
} from "../../../application/push-registration.service.js";
import type { PhonePlatform } from "../../../domain/push-registration.js";
import {
  NewPushDeviceRequest,
  NewPushSubscriptionRequest,
} from "./push.requests.js";

/** A browser that gets notifications. Its address is never given back. */
interface PushSubscriptionResponse {
  id: string;
  createdAt: string;
}

/** A phone that gets notifications. */
interface PushDeviceResponse extends PushSubscriptionResponse {
  platform: PhonePlatform;
}

/** Where the notifications of this login go. It belongs to the person, whatever organization they look at. */
@AnyUser()
@AllowWhenSuspended()
@Controller("v1")
export class PushController {
  constructor(private readonly registrations: PushRegistrationService) {}

  @Get("push-settings")
  settings(): PushSettings {
    return this.registrations.settings();
  }

  @Post("push-subscriptions")
  @LocationOf("/v1/push-subscriptions")
  async subscribe(
    @CurrentUser() caller: PersonCaller,
    @Body() { endpoint, keys }: NewPushSubscriptionRequest,
  ): Promise<PushSubscriptionResponse> {
    const { id, createdAt } = await this.registrations.addBrowser(
      caller,
      endpoint,
      { publicKey: keys.p256dh, secret: keys.auth },
    );
    return { id, createdAt: createdAt.toISOString() };
  }

  @Delete("push-subscriptions/:subscriptionId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async unsubscribe(
    @CurrentUser() caller: PersonCaller,
    @IdParam("subscriptionId") subscriptionId: string,
  ): Promise<void> {
    await this.registrations.removeBrowser(caller, subscriptionId);
  }

  @Post("push-devices")
  @LocationOf("/v1/push-devices")
  async addPhone(
    @CurrentUser() caller: PersonCaller,
    @Body() { token, platform }: NewPushDeviceRequest,
  ): Promise<PushDeviceResponse> {
    const { id, createdAt } = await this.registrations.addPhone(
      caller,
      token,
      platform,
    );
    return { id, platform, createdAt: createdAt.toISOString() };
  }

  @Delete("push-devices/:deviceId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePhone(
    @CurrentUser() caller: PersonCaller,
    @IdParam("deviceId") deviceId: string,
  ): Promise<void> {
    await this.registrations.removePhone(caller, deviceId);
  }
}
