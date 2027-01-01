import { Global, Module } from "@nestjs/common";
import { ReadOnlyCheck } from "./read-only.js";

/** What the guards and the live connection ask about plans. */
@Global()
@Module({ providers: [ReadOnlyCheck], exports: [ReadOnlyCheck] })
export class AuthorizationModule {}
