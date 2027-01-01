import { Injectable } from "@nestjs/common";
import { PeopleLeftBehind } from "@/contexts/organizations/index.js";
import { ListensTo } from "@/shared/events/listens-to.js";
import { AccountErasure } from "../../../application/account-erasure.js";

/** People of a customer that was erased. */
@Injectable()
export class PeopleLeftBehindListener {
  constructor(private readonly accounts: AccountErasure) {}

  @ListensTo(PeopleLeftBehind)
  async erase({ userIds }: PeopleLeftBehind): Promise<void> {
    await this.accounts.erase(userIds);
  }
}
