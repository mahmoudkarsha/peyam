import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { useTranslation } from "react-i18next";
import { Loaded } from "@/shared/ui/loaded";
import { SectionCard } from "@/shared/ui/section-card";
import { type MailSettings, useMail } from "../data/mail-queries";
import { MailForm } from "./mail-form";
import { ResetMail } from "./reset-mail";

/** `/mail`: the server that sends the emails of the platform. */
export function MailPage() {
  const { t } = useTranslation();
  const mail = useMail();
  return (
    <>
      <PageHeader title={t("menu.mail")} description={t("mail.description")} />
      <Loaded query={mail}>{(settings) => <Server {...settings} />}</Loaded>
    </>
  );
}

function Server({ source, current, updatedAt }: MailSettings) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-4">
      <SectionCard title={t("mail.now")}>
        <p>{t(`mail.source.${source}`)}</p>
        {current && (
          <p className="break-all text-muted-foreground">
            <bdi dir="ltr">
              {current.host}:{current.port}
            </bdi>
            <br />
            <bdi dir="ltr">{current.sender}</bdi>
          </p>
        )}
        {updatedAt !== undefined && <ResetMail />}
      </SectionCard>
      <SectionCard title={t("mail.server")}>
        <MailForm current={current} />
      </SectionCard>
    </div>
  );
}
