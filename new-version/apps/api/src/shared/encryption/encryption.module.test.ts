import { ConfigModule } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { expect, it } from "vitest";
import { EncryptionKeys } from "./encryption-keys.js";
import { EncryptionModule } from "./encryption.module.js";
import { SecretBox } from "./secret-box.js";

it("gives a SecretBox with the keys of the checked settings", async () => {
  const keys = new EncryptionKeys(new Map([[3, Buffer.alloc(32, 3)]]), 3);
  const module = await Test.createTestingModule({
    imports: [
      await ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        validate: (env) => ({ ...env, ENCRYPTION_KEYS: keys }),
      }),
      EncryptionModule,
    ],
  }).compile();

  expect(module.get(SecretBox).currentPrefix).toBe("3:");
  await module.close();
});
