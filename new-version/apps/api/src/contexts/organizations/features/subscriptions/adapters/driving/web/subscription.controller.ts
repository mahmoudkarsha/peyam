import { Controller, Get } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { OwnSubscription } from "../../../application/own-subscription.js";
import { Plans } from "../../../application/plans.js";
import {
  toOfferedPlan,
  toSubscriptionResponse,
} from "./subscription.response.js";

/** The plan of the customer, for the owners and admins of its organizations. */
@Controller("v1")
export class SubscriptionController {
  constructor(
    private readonly subscription: OwnSubscription,
    private readonly plans: Plans,
  ) {}

  @Needs("subscription:read")
  @Get("subscription")
  async get(@CurrentMember() caller: MemberCaller) {
    const { subscription, contact } = await this.subscription.get(caller);
    return toSubscriptionResponse(subscription, contact);
  }

  @Needs("subscription:read")
  @Get("plans")
  async offered(@CurrentMember() _caller: MemberCaller) {
    return { items: (await this.plans.offered()).map(toOfferedPlan) };
  }
}
