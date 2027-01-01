import { applyDecorators } from "@nestjs/common";
import { Transform } from "class-transformer";
import {
  IsEmail,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from "class-validator";
import { LOCALES } from "@/shared/languages/locale.js";

/** The longest name that somebody types for a person, an organization or a key. */
const MAX_NAME = 100;

/** A field of a `PATCH` that can be left out. Unlike `IsOptional`, it refuses `null`: these fields always have a value. */
export const IfGiven = () =>
  ValidateIf((_, value: unknown) => value !== undefined);

/** Throws the white space around a text away, before its rules are checked. */
export const Trimmed = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  );

/** A name of 1 to 100 characters. White space around it is thrown away first. */
export const TypedName = (max = MAX_NAME) =>
  applyDecorators(Trimmed(), IsString(), MinLength(1), MaxLength(max));

/** One of the languages that people can choose. */
export const LocaleField = () => IsIn(LOCALES);

/** An email address, in small letters and without white space around it. */
export const EmailAddress = () =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === "string" ? value.trim().toLowerCase() : value,
    ),
    IsEmail(),
    MaxLength(320),
  );
