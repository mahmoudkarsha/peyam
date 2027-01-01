import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  Query,
} from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { KeysetPageRequest, type Page } from "@/shared/http/page.js";
import { IdParam } from "@/shared/http/request-values.js";
import { ContactService } from "../../../application/contacts.service.js";
import { Presences } from "../../../application/ports/presences.js";
import {
  type MemberProfileResponse,
  toProfileResponse,
} from "./member-profile.response.js";

/** The own contacts in the active organization. */
@Controller("v1/me/contacts")
export class ContactController {
  constructor(
    private readonly contacts: ContactService,
    private readonly presences: Presences,
  ) {}

  @Needs("memberProfile:read")
  @Get()
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() page: KeysetPageRequest,
  ): Promise<Page<MemberProfileResponse>> {
    const { items, ...rest } = await this.contacts.list(caller, page);
    const presences = await this.presences.of(
      caller.organizationId,
      items.map(({ userId }) => userId),
    );
    return {
      ...rest,
      items: items.map((profile, at) =>
        toProfileResponse(profile, presences[at]),
      ),
    };
  }

  @Needs("memberProfile:read")
  @Put(":userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async add(
    @CurrentMember() caller: MemberCaller,
    @IdParam("userId") userId: string,
  ): Promise<void> {
    await this.contacts.add(caller, userId);
  }

  @Needs("memberProfile:read")
  @Delete(":userId")
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentMember() caller: MemberCaller,
    @IdParam("userId") userId: string,
  ): Promise<void> {
    await this.contacts.remove(caller, userId);
  }
}
