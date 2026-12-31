import { useTranslation } from "react-i18next";
import { CopyButton } from "../copy-button";

/** The recovery codes of the second step, to copy or to write down. They are shown once. */
export function RecoveryCodes({ codes }: { codes: readonly string[] }) {
  const { t } = useTranslation();
  return (
    <div className="grid justify-items-start gap-4 rounded-lg border bg-muted/50 p-4">
      <ul
        dir="ltr"
        aria-label={t("recoveryCodes.list")}
        className="grid w-full grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-sm"
      >
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <CopyButton
        value={codes.join("\n")}
        label={t("recoveryCodes.copy")}
        variant="outline"
        size="default"
      >
        {t("recoveryCodes.copy")}
      </CopyButton>
    </div>
  );
}
