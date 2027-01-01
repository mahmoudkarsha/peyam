import type { TFunction } from "i18next";
import { ApiError } from "@/shared/http";

/** What a user reads when a call failed: the text of its code, or a general one. */
export function errorText(t: TFunction, error: unknown): string {
  const code = error instanceof ApiError ? error.code : "INTERNAL_ERROR";
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an unknown code falls back to the general text
  return t(`errors.${code as "INTERNAL_ERROR"}`, {
    defaultValue: t("errors.INTERNAL_ERROR"),
  });
}
