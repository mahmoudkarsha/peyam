import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { FieldError } from "@newstarters/talk-ui/primitives/field";
import { MailIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";
import { useResendVerification } from "../data/authentication-queries";
import { nextPage, withRedirect } from "../domain/next-page";
import { AuthLink } from "./auth-link";

/** `/verify-email`: an email is on its way, and here it can be sent once more. */
export function VerifyEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const email = params.get("email");
  const next = nextPage(params.get("redirect"));

  return (
    <AuthCard
      icon={MailIcon}
      title={t("authentication.verifyTitle")}
      description={
        email === null
          ? t("authentication.verifyNoEmail")
          : t("authentication.verifyText", { email })
      }
      footer={
        <AuthLink to={withRedirect("/sign-in", next)}>
          {t("authentication.backToSignIn")}
        </AuthLink>
      }
    >
      {email !== null && <Resend email={email} next={next} />}
    </AuthCard>
  );
}

function Resend({ email, next }: { email: string; next: string }) {
  const { t } = useTranslation();
  const resend = useResendVerification(next);
  return (
    <div className="grid gap-2">
      <Button
        variant="outline"
        disabled={resend.isPending}
        onClick={() => {
          resend.mutate(email, {
            onSuccess: () => toast.success(t("authentication.resent")),
          });
        }}
      >
        {t("authentication.resend")}
      </Button>
      {resend.isError && <FieldError>{errorText(t, resend.error)}</FieldError>}
    </div>
  );
}
