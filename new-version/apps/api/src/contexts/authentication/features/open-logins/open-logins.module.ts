import { Module } from "@nestjs/common";
import { DbLoginRepository } from "./adapters/driven/persistence/db-login.repository.js";
import { OpenLogins } from "./application/open-logins.js";
import { LoginRepository } from "./application/ports/login.repository.js";

/** Binds the port to its adapter (DES-HEX-02c). */
@Module({
  providers: [
    OpenLogins,
    { provide: LoginRepository, useClass: DbLoginRepository },
  ],
  exports: [OpenLogins],
})
export class OpenLoginsModule {}
