import { AuthLayout as AuthFrame } from "@newstarters/talk-ui/components/auth/auth-layout";
import { BrandPanel } from "@newstarters/talk-ui/components/auth/brand-panel";
import { useTranslation } from "react-i18next";
import { Outlet, ScrollRestoration } from "react-router";
import { appConfig } from "@/shared/config/app-config";
import { usePageFocus } from "./use-page-focus";

// Read once: a page doesn't live past a new year in a way that matters.
const YEAR = new Date().getFullYear();
const POINTS = ["actions", "secondStep", "noContent"] as const;

/** The pages before the login: the form beside a word about what this console is. */
export function AuthLayout() {
  const { t } = useTranslation();
  usePageFocus();
  return (
    <>
      <AuthFrame
        platformName={appConfig.platformName}
        panel={
          <BrandPanel
            headline={t("brand.headline")}
            text={t("brand.text")}
            points={POINTS.map((point) => t(`brand.points.${point}`))}
            footer={t("brand.footer", { year: YEAR })}
          />
        }
      >
        <Outlet />
      </AuthFrame>
      <ScrollRestoration />
    </>
  );
}
