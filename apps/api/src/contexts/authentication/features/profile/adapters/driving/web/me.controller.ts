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
import { GroupMakers } from "../../../application/ports/group-makers.js";

/** An account, as the contract describes it. */
type MeResponse = Account & {
  activeOrganizationId?: string;
  /** Missing while no organization is chosen. */
  createsGroups?: boolean;
};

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
    private readonly groupMakers: GroupMakers,
    private readonly uow: UnitOfWork,
  ) {}

  @AnyUser()
  @AllowWhenSuspended()
  @AllowWithoutSecondStep()
  @Get()
  async me(@CurrentUser() caller: PersonCaller): Promise<MeResponse> {
    return this.describe(caller);
  }

  @AnyUser()
  @AllowWhenSuspended()
  @AllowWithoutSecondStep()
  @Patch()
  async change(
    @CurrentUser() caller: PersonCaller,
    @Body() { name, locale }: ChangeMeRequest,
  ): Promise<MeResponse> {
    await this.uow.run(async () =>
      this.accounts.change(caller.id, { name, locale }),
    );
    return this.describe(caller);
  }

  private async describe({
    id,
    organizationId,
  }: PersonCaller): Promise<MeResponse> {
    const account = await this.uow.run(async () => this.accounts.describe(id));
    if (organizationId === undefined) return account;
    // A transaction of its own: this one is for the organization.
    const createsGroups = await this.groupMakers.includes(organizationId, id);
    return { ...account, activeOrganizationId: organizationId, createsGroups };
  }
}
