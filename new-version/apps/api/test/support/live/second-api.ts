import "reflect-metadata";
import type { AddressInfo } from "node:net";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { AppModule } from "@/app.module.js";
import { APP_OPTIONS, configureApp } from "@/configure-app.js";
import { LiveTimes } from "@/shared/live/live-times.js";
import { protectApp } from "@/shared/running/running.module.js";
import { ExampleAreaModule } from "../example-area/index.js";

/*
 * Another copy of the API in a process of its own, started as `main.ts` starts it: with the limit for overload, and it stops in order. It
 * has the example area too, and its times come from the command line. It says on which port it listens.
 */

const times = process.argv[2];
const builder = Test.createTestingModule({
  imports: [AppModule, ExampleAreaModule],
});
if (times !== undefined)
  builder.overrideProvider(LiveTimes).useValue(JSON.parse(times));
const module = await builder.compile();
// oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment -- Nest's options are a class, and are always given as an object
const app = module.createNestApplication<NestExpressApplication>(APP_OPTIONS);
configureApp(app);
protectApp(app);
await app.listen(0, "127.0.0.1");
const { port } = app.getHttpServer().address() as AddressInfo;
// Windows has no signals between processes: there, `kill("SIGTERM")` ends it like a power cut. So it is asked, and tells itself.
process.stdin.once("data", () => process.emit("SIGTERM"));
process.stdout.write(`\nLISTENING ${port}\n`);
