import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { codeOfRefusal } from "../data/refusals";
import { useEndText } from "./use-call-texts";

/** What the user reads when something about a call was refused. */
export function useRefusalText() {
  const { t } = useTranslation();
  const endText = useEndText();
  return useCallback(
    (error: unknown): string => {
      const code = codeOfRefusal(error);
      return code === undefined
        ? t("errors.INTERNAL_ERROR")
        : endText({ kind: "refused", code });
    },
    [t, endText],
  );
}
