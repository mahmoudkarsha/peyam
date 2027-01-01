import { AuthCard } from "@newstarters/talk-ui/components/auth/auth-card";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import {
  nextPage,
  signInAddress,
  useLogOut,
  useUser,
} from "@/features/authentication";
import { useSecondStepDone } from "@/shared/errors/second-step";
import { TwoFactorDialogs, type TwoFactorTask } from "./two-factor-dialogs";

/**
 * `/second-step`: where the API's refusal for a missing second step leads. It sets one up, or, when there is one already, asks to
 * sign in again with it. It asks the API for nothing that would be refused, and signing out is always offered.
 */
export function SecondStepPage() {
  const { data: user } = useUser();
  return user ? <SecondStep hasOne={user.hasSecondFactor} /> : null;
}

function SecondStep({ hasOne }: { hasOne: boolean }) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const next = nextPage(params.get("redirect"));
  const navigate = useNavigate();
  const done = useSecondStepDone();
  const logOut = useLogOut();
  // As it was when the page opened: setting one up here must not turn the page into the other one under the dialogs.
  const [hadOne] = useState(hasOne);
  const [task, setTask] = useState<TwoFactorTask>();
  const leave = async (to: string) => {
    await logOut.mutateAsync();
    await navigate(to);
  };
  return (
    <AuthCard
      icon={ShieldCheckIcon}
      title={t("secondStep.title")}
      description={t(hadOne ? "secondStep.againText" : "secondStep.text")}
    >
      <div className="grid gap-2">
        {hadOne ? (
          <Button onClick={() => void leave(signInAddress(next, ""))}>
            {t("secondStep.signInAgain")}
          </Button>
        ) : (
          <Button
            onClick={() => {
              setTask("enable");
            }}
          >
            {t("secondStep.setUp")}
          </Button>
        )}
        <Button variant="ghost" onClick={() => void leave("/sign-in")}>
          {t("secondStep.signOut")}
        </Button>
      </div>
      <TwoFactorDialogs
        task={task}
        onClose={() => {
          setTask(undefined);
        }}
        onFinished={() => {
          done();
          void navigate(next, { replace: true });
        }}
      />
    </AuthCard>
  );
}
