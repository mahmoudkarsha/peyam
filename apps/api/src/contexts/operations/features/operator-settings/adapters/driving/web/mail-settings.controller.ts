import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Put,
  Req,
} from "@nestjs/common";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import type { AuthenticatedRequest } from "@/shared/authentication/current-caller.js";
import { MailSettingsService } from "../../../application/mail-settings.service.js";
import type { MailOrder } from "../../../domain/mail-settings.js";
import { Confirmations } from "./confirmations.js";
import {
  ConfirmedRequest,
  MailSettingsRequest,
} from "./operator-settings.requests.js";
import { toMailResponse } from "./operator-settings.response.js";

/** `/v1/operations/mail-settings`, for super admins. */
@Controller("v1/operations/mail-settings")
export class MailSettingsController {
  constructor(
    private readonly mail: MailSettingsService,
    private readonly confirmations: Confirmations,
  ) {}

  @Needs("platformSettings:read")
  @Get()
  async get() {
    return toMailResponse(await this.mail.get());
  }

  @Needs("platformSettings:update")
  @Put()
  async save(
    @Req() request: AuthenticatedRequest,
    @Body() body: MailSettingsRequest,
  ) {
    const by = await this.confirmations.confirm(request, body);
    return toMailResponse(await this.mail.save(by, orderIn(body)));
  }

  @Needs("platformSettings:update")
  @Post("reset")
  @HttpCode(200)
  async reset(
    @Req() request: AuthenticatedRequest,
    @Body() body: ConfirmedRequest,
  ) {
    const by = await this.confirmations.confirm(request, body);
    return toMailResponse(await this.mail.reset(by));
  }

  @Needs("platformSettings:update")
  @Post("send-test")
  @HttpCode(204)
  async sendTest(
    @Req() request: AuthenticatedRequest,
    @Body() body: MailSettingsRequest,
  ): Promise<void> {
    const by = await this.confirmations.confirm(request, body);
    await this.mail.sendTest(by, orderIn(body));
  }
}

function orderIn(body: MailSettingsRequest): MailOrder {
  const { host, port, username, password, sender } = body;
  return { host, port, username, password, sender };
}
