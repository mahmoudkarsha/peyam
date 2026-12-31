import {
  createParamDecorator,
  type ExecutionContext,
  Param,
  ParseUUIDPipe,
} from "@nestjs/common";
import type { Request } from "express";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { type Locale, localeOfHeader } from "@/shared/languages/locale.js";

/** An ID in the address. Something else gives `VALIDATION_FAILED`. */
export const IdParam = (name: string) =>
  Param(
    name,
    new ParseUUIDPipe({
      exceptionFactory: () =>
        new ValidationFailedError([{ field: name, code: "WRONG_FORMAT" }]),
    }),
  );

/** The language that `Accept-Language` names, for somebody whose own isn't known. */
export const HeaderLocale = createParamDecorator(
  (_: unknown, context: ExecutionContext): Locale =>
    localeOfHeader(
      context.switchToHttp().getRequest<Request>().get("Accept-Language"),
    ),
);

const MAX_KEY_LENGTH = 255;

/** The header with which a repeated request creates nothing twice (API-DES-05). The customer chooses the text. */
export const IdempotencyKey = createParamDecorator(
  (_: unknown, context: ExecutionContext): string | undefined => {
    const key = context
      .switchToHttp()
      .getRequest<Request>()
      .get("Idempotency-Key");
    if (key === undefined) return undefined;
    if (key !== "" && key.length <= MAX_KEY_LENGTH) return key;
    const code = key === "" ? "TOO_SHORT" : "TOO_LONG";
    throw new ValidationFailedError([{ field: "Idempotency-Key", code }]);
  },
);
