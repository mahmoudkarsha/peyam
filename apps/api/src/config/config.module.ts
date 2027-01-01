import { ConfigModule } from "@nestjs/config";
import { validateEnv } from "./env.schema.js";

/** Reads the environment once, when the app starts. Everything else gets its settings from `ConfigService`. */
export const environmentModule = ConfigModule.forRoot({
  isGlobal: true,
  cache: true,
  ignoreEnvFile: true,
  validate: validateEnv,
});
