import { Module } from "@nestjs/common";
import { DbAccountRepository } from "./adapters/driven/persistence/db-account.repository.js";
import { PeopleLeftBehindListener } from "./adapters/driving/events/people-left-behind.listener.js";
import { AccountDirectory } from "./application/account-directory.service.js";
import { AccountErasure } from "./application/account-erasure.js";
import { AccountRepository } from "./application/ports/account.repository.js";

/** Binds the port of the accounts to its adapter. */
@Module({
  providers: [
    AccountDirectory,
    AccountErasure,
    PeopleLeftBehindListener,
    { provide: AccountRepository, useClass: DbAccountRepository },
  ],
  exports: [AccountDirectory],
})
export class AccountsModule {}
