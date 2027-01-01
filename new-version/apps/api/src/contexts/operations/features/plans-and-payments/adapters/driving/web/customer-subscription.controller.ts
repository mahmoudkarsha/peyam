import { Body, Controller, Get, Patch, Query } from "@nestjs/common";
import {
  Needs,
  NeedsAsSuperAdmin,
} from "@/shared/authorization/authorization.guard.js";
import { mapPage, readCursor } from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import { sentFields } from "../../../../../shared/sent-fields.js";
import { SubscriptionBook } from "../../../application/ports/subscription-book.js";
import { toSubscriptionResponse } from "./plans-and-payments.responses.js";
import {
  SubscriptionListRequest,
  UpdateSubscriptionRequest,
} from "./subscription.requests.js";

/** What each customer has, for super admins. An owner has a permission with the same name, for their own customer only. */
@Controller("v1/operations")
export class CustomerSubscriptionController {
  constructor(private readonly subscriptions: SubscriptionBook) {}

  @NeedsAsSuperAdmin("subscription:read")
  @Get("subscriptions")
  async list(@Query() { filter, limit, cursor }: SubscriptionListRequest) {
    const after =
      cursor === undefined ? undefined : readCursor(cursor, ["time", "id"]);
    return mapPage(
      await this.subscriptions.list({ filter, limit, after }),
      toSubscriptionResponse,
    );
  }

  @NeedsAsSuperAdmin("subscription:read")
  @Get("customers/:customerId/subscription")
  async get(@IdParam("customerId") id: string) {
    return toSubscriptionResponse(await this.subscriptions.get(id));
  }

  @Needs("subscription:update")
  @Patch("customers/:customerId/subscription")
  async change(
    @IdParam("customerId") id: string,
    @Body() body: UpdateSubscriptionRequest,
  ) {
    const { extraLimits, ...changes } = sentFields(body);
    return toSubscriptionResponse(
      await this.subscriptions.change(id, {
        ...changes,
        // Without the fields that weren't sent: they are as in the plan.
        ...(extraLimits === undefined
          ? {}
          : { extraLimits: withoutMissing(extraLimits) }),
      }),
    );
  }
}

function withoutMissing<Values extends object>(values: Values) {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  ) as Partial<Values>;
}
