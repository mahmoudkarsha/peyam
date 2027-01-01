import {
  EntityManager,
  MikroORM,
  PostgreSqlDriver,
} from "@mikro-orm/postgresql";
import { ReflectMetadataProvider } from "@mikro-orm/decorators/legacy";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Global, Logger, Module, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Pool } from "pg";
import { LargeResults } from "@/shared/running/results/large-results.js";
import { watchPostgres } from "@/shared/running/results/watch-postgres.js";
import { MikroOrmUnitOfWork } from "./mikro-orm-unit-of-work.js";
import { UnitOfWork } from "./unit-of-work.js";

const logger = new Logger("DatabaseModule");

/** The connection to Postgres, and the one `UnitOfWork` of the app (TECH-DATA-06). */
@Global()
@Module({
  imports: [
    MikroOrmModule.forRootAsync({
      driver: PostgreSqlDriver,
      inject: [ConfigService, LargeResults],
      useFactory: (
        config: ConfigService<
          { DATABASE_URL: string; DATABASE_POOL_SIZE: number },
          true
        >,
        results: LargeResults,
      ) => ({
        clientUrl: config.get("DATABASE_URL", { infer: true }),
        // README.md here says how many all copies of the app need together.
        pool: { max: config.get("DATABASE_POOL_SIZE", { infer: true }) },
        autoLoadEntities: true,
        // The shared parts work without any, so the app starts before the first feature is here.
        discovery: { warnWhenNoEntities: false },
        metadataProvider: ReflectMetadataProvider,
        driverOptions: {
          onPoolCreated: (pool: Pool) => {
            // Without this, a lost connection stops the whole app.
            pool.on("error", (error) => {
              logger.error({ err: error }, "database connection lost");
            });
            watchPostgres(pool, results);
          },
        },
      }),
    }),
  ],
  providers: [
    {
      provide: UnitOfWork,
      useFactory: (em: EntityManager) => new MikroOrmUnitOfWork(em),
      inject: [EntityManager],
    },
  ],
  exports: [UnitOfWork],
})
export class DatabaseModule implements OnModuleInit {
  constructor(private readonly orm: MikroORM) {}

  /** MikroORM connects at the first query, but its health check says "not connected" until somebody calls this. */
  async onModuleInit(): Promise<void> {
    await this.orm.connect();
  }
}
