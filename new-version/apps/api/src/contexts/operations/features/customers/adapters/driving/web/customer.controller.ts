import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { LocationOf } from "@/shared/http/location-of.js";
import { mapPage, type Page } from "@/shared/http/page.js";
import {
  HeaderLocale,
  IdempotencyKey,
  IdParam,
} from "@/shared/http/request-values.js";
import type { Locale } from "@/shared/languages/locale.js";
import { sentFields } from "../../../../../shared/sent-fields.js";
import { CustomerChangeService } from "../../../application/customer-changes.service.js";
import { CustomerCreation } from "../../../application/customer-creation.service.js";
import { CustomerDirectory } from "../../../application/customer-directory.js";
import {
  CreateCustomerRequest,
  CustomerListRequest,
  UpdateCustomerRequest,
} from "./customer.requests.js";
import {
  type CustomerResponse,
  toCustomerResponse,
} from "./customer.response.js";

/** `/v1/operations/customers`, for super admins. */
@Controller("v1/operations/customers")
export class CustomerController {
  constructor(
    private readonly directory: CustomerDirectory,
    private readonly changes: CustomerChangeService,
    private readonly creation: CustomerCreation,
  ) {}

  @Needs("customer:read")
  @Get()
  async list(
    @Query() { search, limit, cursor }: CustomerListRequest,
  ): Promise<Page<CustomerResponse>> {
    return mapPage(
      await this.directory.list({ search, limit, cursor }),
      toCustomerResponse,
    );
  }

  @Needs("customer:read")
  @Get(":customerId")
  async get(@IdParam("customerId") id: string): Promise<CustomerResponse> {
    return toCustomerResponse(await this.directory.get(id));
  }

  @Needs("customer:create")
  @Post()
  @LocationOf("/v1/operations/customers")
  async create(
    @CurrentUser() caller: PersonCaller,
    @Body() body: CreateCustomerRequest,
    @IdempotencyKey() idempotencyKey: string | undefined,
    @HeaderLocale() asked: Locale,
  ): Promise<CustomerResponse> {
    const id = await this.creation.create(
      caller,
      Object.assign(body, { ownerLocale: body.ownerLocale ?? asked }),
      idempotencyKey,
    );
    return toCustomerResponse(await this.directory.get(id));
  }

  @Needs("customer:update")
  @Patch(":customerId")
  async change(
    @IdParam("customerId") id: string,
    @Body() body: UpdateCustomerRequest,
  ): Promise<CustomerResponse> {
    await this.changes.change(id, sentFields(body));
    return toCustomerResponse(await this.directory.get(id));
  }

  @Needs("customer:update")
  @Post(":customerId/send-invitation")
  @HttpCode(HttpStatus.NO_CONTENT)
  async invite(@IdParam("customerId") id: string): Promise<void> {
    await this.changes.invite(id);
  }
}
