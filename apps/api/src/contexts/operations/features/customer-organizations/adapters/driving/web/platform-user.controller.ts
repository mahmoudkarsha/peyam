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
import { mapPage } from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import { PlatformOverview } from "../../../application/platform-overview.service.js";
import { PlatformUserService } from "../../../application/platform-user.service.js";
import { BanRequest, UserListRequest } from "./organization.requests.js";
import { toUserResponse } from "./organization.response.js";

/** `/v1/operations/users`, for super admins. */
@Controller("v1/operations/users")
export class PlatformUserController {
  constructor(private readonly users: PlatformUserService) {}

  @Needs("platformUser:read")
  @Get()
  async list(@Query() { search, limit, cursor }: UserListRequest) {
    return mapPage(
      await this.users.list({ search, limit, cursor }),
      toUserResponse,
    );
  }

  @Needs("platformUser:ban")
  @Post(":userId/ban")
  @HttpCode(HttpStatus.OK)
  async ban(
    @CurrentUser() caller: PersonCaller,
    @IdParam("userId") id: string,
    @Body() { reason, expiresInSeconds }: BanRequest,
  ) {
    const expiresAt =
      expiresInSeconds === undefined
        ? undefined
        : new Date(Date.now() + expiresInSeconds * 1000);
    return toUserResponse(
      await this.users.ban(caller.id, id, { reason, expiresAt }),
    );
  }

  @Needs("platformUser:ban")
  @Post(":userId/unban")
  @HttpCode(HttpStatus.OK)
  async unban(@IdParam("userId") id: string) {
    return toUserResponse(await this.users.unban(id));
  }

  @Needs("platformUser:signOut")
  @Post(":userId/sign-out")
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(@IdParam("userId") id: string): Promise<void> {
    await this.users.signOut(id);
  }
}

/** `/v1/operations/overview`, for super admins. */
@Controller("v1/operations/overview")
export class PlatformOverviewController {
  constructor(private readonly overview: PlatformOverview) {}

  @Needs("platformOverview:read")
  @Get()
  async get() {
    const { queues, onlineUsers, ...counts } = await this.overview.get();
    return {
      ...counts,
      ...(onlineUsers === undefined ? {} : { onlineUsers }),
      redis: queues === undefined ? "DOWN" : "UP",
      queues: queues ?? [],
    };
  }
}
