import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@newstarters/talk-ui/primitives/card";
import { MailIcon, PhoneIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Subscription } from "../data/plan-queries";

const LINK =
  "inline-flex min-h-11 items-center gap-2 font-medium break-all underline underline-offset-4";

/** How to reach the provider for a payment or a larger plan. Nothing is paid in the app. */
export function Contact({
  contact: { email, phone },
}: {
  contact: Subscription["contact"];
}) {
  const { t } = useTranslation();
  const hasNone = email === undefined && phone === undefined;
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("plan.contactTitle")}</h2>
        </CardTitle>
        <CardDescription>
          {t(hasNone ? "plan.noContact" : "plan.contactText")}
        </CardDescription>
      </CardHeader>
      {!hasNone && (
        <CardContent className="flex flex-col items-start">
          {email !== undefined && (
            <a className={LINK} href={`mailto:${email}`}>
              <MailIcon aria-hidden className="size-4 shrink-0" />
              <bdi dir="ltr">{email}</bdi>
            </a>
          )}
          {phone !== undefined && (
            <a className={LINK} href={`tel:${phone.replaceAll(/[^+\d]/g, "")}`}>
              <PhoneIcon aria-hidden className="size-4 shrink-0" />
              <bdi dir="ltr">{phone}</bdi>
            </a>
          )}
        </CardContent>
      )}
    </Card>
  );
}
