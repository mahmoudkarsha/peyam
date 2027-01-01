import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module, type OnModuleInit } from "@nestjs/common";
import { OrganizationStandings } from "@/shared/authentication/organization-standings.js";
import { RedisStandingCache } from "./adapters/driven/cache/redis-standing-cache.js";
import { DbStandingRepository } from "./adapters/driven/persistence/db-standing.repository.js";
import { StandingOrmModel } from "./adapters/driven/persistence/standing.orm-model.js";
import { OrganizationSuspensions } from "./application/organization-suspensions.js";
import { StandingCache } from "./application/ports/standing-cache.js";
import { StandingRepository } from "./application/ports/standing.repository.js";
import { StandingReader } from "./application/standing-reader.js";
import { StandingRecords } from "./application/standing-records.js";

/** Binds every port to its adapter (DES-HEX-02c), and tells the guards how to read whether an organization may be used. */
@Module({
  imports: [MikroOrmModule.forFeature([StandingOrmModel])],
  providers: [
    OrganizationSuspensions,
    StandingReader,
    StandingRecords,
    { provide: StandingRepository, useClass: DbStandingRepository },
    { provide: StandingCache, useClass: RedisStandingCache },
  ],
  exports: [OrganizationSuspensions],
})
export class OrganizationStandingModule implements OnModuleInit {
  constructor(
    private readonly standings: OrganizationStandings,
    private readonly reader: StandingReader,
  ) {}

  onModuleInit(): void {
    this.standings.findWith(async (organizationId) =>
      this.reader.find(organizationId),
    );
  }
}
