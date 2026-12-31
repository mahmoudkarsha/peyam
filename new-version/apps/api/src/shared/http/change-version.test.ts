import { IsOptional, IsString } from "class-validator";
import { describe, expect, it } from "vitest";
import {
  type FieldError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import { validationPipe } from "@/shared/errors/validation.js";
import { ChangeVersion } from "./change-version.js";

class Changes {
  @ChangeVersion()
  version!: number;

  @IsOptional()
  @IsString()
  title?: string | null;
}

/** What is wrong with this body. */
async function errorsOf(body: object): Promise<readonly FieldError[]> {
  try {
    await validationPipe.transform(body, { type: "body", metatype: Changes });
    return [];
  } catch (error) {
    if (error instanceof ValidationFailedError) return error.errors;
    throw error;
  }
}

describe("ChangeVersion", () => {
  it.each([{ title: "New" }, { title: null }])(
    "takes a version with %j",
    async (changes) => {
      expect(await errorsOf({ version: 1, ...changes })).toEqual([]);
    },
  );

  it.each([
    [{ version: 1 }, "WRONG_FORMAT"],
    [{ version: 0, title: "New" }, "WRONG_FORMAT"],
    [{ version: "1", title: "New" }, "WRONG_FORMAT"],
    [{ title: "New" }, "REQUIRED"],
  ])("refuses %j", async (body, code) => {
    expect(await errorsOf(body)).toEqual([{ field: "version", code }]);
  });
});
