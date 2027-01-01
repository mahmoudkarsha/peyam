import { Button } from "@newstarters/talk-ui/primitives/button";
import { useTranslation } from "react-i18next";
import { joinCall } from "../data/call-actions";
import { forgetLostCall, useLostCall, useMe } from "../data/use-call";
import { targetOf } from "../domain/call";
import { CallCard } from "./call-card";

/** After a reload in the middle of a group call: the way back. Nothing is switched on before the user says so. */
export function LostCall() {
  const { t } = useTranslation();
  const me = useMe();
  const call = useLostCall();
  if (!call || !me) return null;
  const target = targetOf(call, me.userId, t("calls.unknown"));
  return (
    <CallCard
      label={t("calls.window", { name: target.title })}
      actions={
        <>
          <Button variant="outline" onClick={forgetLostCall}>
            {t("calls.notNow")}
          </Button>
          <Button
            onClick={() => {
              joinCall(me, target, call, false);
            }}
          >
            {t("calls.joinAgain")}
          </Button>
        </>
      }
    >
      {t("calls.wasIn", { name: target.title })}
    </CallCard>
  );
}
