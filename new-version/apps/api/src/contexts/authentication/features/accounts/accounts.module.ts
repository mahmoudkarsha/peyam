import { Module } from "@nestjs/common";
import { DbAccountRepository } from "./adapters/driven/persistence/db-account.repository.js";
import { AccountDirectory } from "./application/account-directory.service.js";
import { AccountRepository } from "./application/ports/account.repository.js";

/** Binds the port of the accounts to its adapter. */
@Module({
  providers: [
    AccountDirectory,
    { provide: AccountRepository, useClass: DbAccountRepository },
  ],
  exports: [AccountDirectory],
})
export class AccountsModule {}
