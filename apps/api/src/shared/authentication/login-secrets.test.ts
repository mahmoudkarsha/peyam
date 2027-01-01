import { ConfigService } from "@nestjs/config";
import { describe, expect, it } from "vitest";
import type { Env } from "@/config/env.schema.js";
import { loginSecretsIn } from "./login-secrets.js";

const read = (list: string | undefined) =>
  loginSecretsIn(
    new ConfigService<Env, true>({
      BETTER_AUTH_SECRET: "first",
      BETTER_AUTH_SECRETS: list,
    }),
  );

describe("the secrets of the login", () => {
  it("are only the first one until it is changed", () => {
    expect(read(undefined)).toEqual({
      current: "first",
      first: "first",
      later: [],
    });
  });

  it("sign with the first of the list, and keep the others", () => {
    expect(read("2:newest:with-colon,1:newer")).toEqual({
      current: "newest:with-colon",
      first: "first",
      later: [
        { version: 2, value: "newest:with-colon" },
        { version: 1, value: "newer" },
      ],
    });
  });
});
