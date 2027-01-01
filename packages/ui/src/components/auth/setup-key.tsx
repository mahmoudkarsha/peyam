import { useTranslation } from "react-i18next";
import QRCode from "react-qr-code";
import { CopyButton } from "../copy-button";
import { groupKey } from "./code.ts";

/** The key for an authenticator app: as a picture to scan, as a link for the phone itself, and as text to type. */
export function SetupKey({ uri }: { uri: string }) {
  const { t } = useTranslation();
  const key = new URL(uri).searchParams.get("secret") ?? "";
  return (
    <div className="grid gap-4 text-sm">
      {/* A scanner needs a light ground, also in the dark theme. */}
      <div className="mx-auto rounded-lg border bg-qr-ground p-3">
        <QRCode value={uri} size={160} title={t("setupKey.qrCode")} />
      </div>
      <div className="grid gap-1.5">
        <p className="font-medium">{t("setupKey.key")}</p>
        <div className="flex items-center gap-3">
          <code dir="ltr" className="min-w-0 flex-1 font-mono break-all">
            {groupKey(key)}
          </code>
          <CopyButton
            value={key}
            label={t("setupKey.copy")}
            variant="outline"
          />
        </div>
      </div>
      <a
        href={uri}
        className="inline-flex min-h-6 items-center justify-self-start font-medium text-primary underline-offset-4 hover:underline"
      >
        {t("setupKey.openApp")}
      </a>
    </div>
  );
}
