import { Body, Controller, Get, Patch } from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { CurrentUser } from "@/shared/authentication/current-caller.js";
import {
  AllowWhenSuspended,
  AllowWithoutSecondStep,
} from "@/shared/authentication/marks.js";
import { AnyUser } from "@/shared/authorization/authorization.guard.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  IfGiven,
  LocaleField,
  TypedName,
} from "@/shared/http/request-fields.js";
import type { Locale } from "@/shared/languages/locale.js";
import {
  type Account,
  AccountProfiles,
} from "../../../application/ports/account-profiles.js";

/** An account, as the contract describes it. */
type MeResponse = Account & { activeOrganizationId?: string };

/** What somebody changes about their account. */
export class ChangeMeRequest {
  @IfGiven()
  @TypedName()
  name?: string;

  @IfGiven()
  @LocaleField()
  locale?: Locale;
}

/** The own account. It needs no organization, and works while the chosen one is suspended. */
@Controller("v1/me")
export class MeController {
  constructor(
    private readonly accounts: AccountProfiles,
    private readonly uow: UnitOfWork,
  ) {}

  @AnyUser()
  @AllowWhenSuspended()
  @AllowWithoutSecondStep()
  @Get()
  async me(@CurrentUser() caller: PersonCaller): Promise<MeResponse> {
    return this.uow.run(async () => this.describe(caller));
  }

  @AnyUser()
  @AllowWhenSuspended()
  @AllowWithoutSecondStep()
  @Patch()
  async change(
    @CurrentUser() caller: PersonCaller,
    @Body() { name, locale }: ChangeMeRequest,
  ): Promise<MeResponse> {
    return this.uow.run(async () => {
      await this.accounts.change(caller.id, { name, locale });
      return this.describe(caller);
    });
  }

  private async describe({
    id,
    organizationId,
  }: PersonCaller): Promise<MeResponse> {
    const account = await this.accounts.describe(id);
    return organizationId === undefined
      ? account
      : { ...account, activeOrganizationId: organizationId };
  }
}
