import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import type { Env } from "./config/env.schema.js";
import { APP_OPTIONS, configureApp } from "./configure-app.js";
import { protectApp } from "./shared/running/running.module.js";

const app = await NestFactory.create<NestExpressApplication>(
  AppModule,
  // oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment -- Nest's options are a class, and are always given as an object
  APP_OPTIONS,
);
configureApp(app);
protectApp(app);
const config = app.get<ConfigService<Env, true>>(ConfigService);
await app.listen(config.get("PORT", { infer: true }), "0.0.0.0");
