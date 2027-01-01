import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { mapPage, readCursor } from "@/shared/http/page.js";
import { IdempotencyKey, IdParam } from "@/shared/http/request-values.js";
import { ownKey } from "../../../../../shared/own-key.js";
import { PaymentBook } from "../../../application/ports/payment-book.js";
import { toPaymentResponse } from "./plans-and-payments.responses.js";
import {
  CancelPaymentRequest,
  PaymentListRequest,
  RecordPaymentRequest,
} from "./subscription.requests.js";

/** `/v1/operations/payments`, for super admins: money that they saw arrive, and wrote down. */
@Controller("v1/operations/payments")
export class PaymentController {
  constructor(private readonly payments: PaymentBook) {}

  @Needs("payment:read")
  @Get()
  async list(@Query() { customerId, limit, cursor }: PaymentListRequest) {
    const after =
      cursor === undefined ? undefined : readCursor(cursor, ["time", "id"]);
    return mapPage(
      await this.payments.list({ customerId, limit, after }),
      toPaymentResponse,
    );
  }

  @Needs("payment:create")
  @Post()
  @LocationOf("/v1/operations/payments")
  async record(
    @CurrentUser() caller: PersonCaller,
    @Body() body: RecordPaymentRequest,
    @IdempotencyKey() key: string | undefined,
  ) {
    return toPaymentResponse(
      await this.payments.record(caller.id, body, ownKey(caller, key)),
    );
  }

  @Needs("payment:create")
  @Post(":paymentId/cancel")
  @HttpCode(HttpStatus.OK)
  async cancel(
    @IdParam("paymentId") id: string,
    @Body() { reason }: CancelPaymentRequest,
  ) {
    return toPaymentResponse(await this.payments.cancel(id, reason));
  }
}
