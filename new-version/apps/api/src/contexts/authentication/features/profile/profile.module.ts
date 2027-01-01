import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { loginSecretsIn } from "@/shared/authentication/login-secrets.js";
import { AreaGroupMakers } from "./adapters/driven/organizations/area-group-makers.js";
import { DbAccountProfiles } from "./adapters/driven/persistence/db-account-profiles.js";
import { DbSessionRepository } from "./adapters/driven/persistence/db-session.repository.js";
import { DbUnconfirmedAccounts } from "./adapters/driven/persistence/db-unconfirmed-accounts.js";
import { AddressProofRules } from "./adapters/driving/auth/address-proof.rules.js";
import { SessionSchedules } from "./adapters/driving/schedules/session-schedules.js";
import { MeController } from "./adapters/driving/web/me.controller.js";
import { SessionController } from "./adapters/driving/web/session.controller.js";
import {
  AddressProofService,
  PROOF_SETTINGS,
  type ProofSettings,
} from "./application/address-proof.service.js";
import { AccountProfiles } from "./application/ports/account-profiles.js";
import { GroupMakers } from "./application/ports/group-makers.js";
import { SessionRepository } from "./application/ports/session.repository.js";
import { UnconfirmedAccounts } from "./application/ports/unconfirmed-accounts.js";
import { SessionService } from "./application/session.service.js";

/** Binds every port of the profile to its adapter. */
@Module({
  imports: [OrganizationsAreaModule],
  controllers: [MeController, SessionController],
  providers: [
    AddressProofService,
    { provide: AccountProfiles, useClass: DbAccountProfiles },
    { provide: GroupMakers, useClass: AreaGroupMakers },
    { provide: UnconfirmedAccounts, useClass: DbUnconfirmedAccounts },
    {
      provide: PROOF_SETTINGS,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): ProofSettings => ({
        secret: loginSecretsIn(config).current,
        webOrigin: config.get("WEB_ORIGIN", { infer: true }),
      }),
    },
    AddressProofRules,
    SessionService,
    SessionSchedules,
    { provide: SessionRepository, useClass: DbSessionRepository },
  ],
})
export class ProfileModule {}
