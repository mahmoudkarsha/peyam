import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { EncryptionKeys } from "./encryption-keys.js";
import { SecretBox } from "./secret-box.js";

/** Gives every feature the one `SecretBox`. The keys were read and checked with the other settings. */
@Global()
@Module({
  providers: [
    {
      provide: SecretBox,
      useFactory: (
        config: ConfigService<{ ENCRYPTION_KEYS: EncryptionKeys }, true>,
      ) => new SecretBox(config.get("ENCRYPTION_KEYS", { infer: true })),
      inject: [ConfigService],
    },
  ],
  exports: [SecretBox],
})
export class EncryptionModule {}
