import { useTranslation } from "react-i18next";
import { useOngoingCalls } from "../data/call-queries";
import { useMe } from "../data/use-call";
import { targetOf, type CallPerson, type KnownCall } from "../domain/call";
import { joinable } from "../domain/ongoing";
import { CallTargetAvatar } from "./call-avatar";
import { CallButtons } from "./call-buttons";
import { RecordedBadge } from "./recorded-badge";

/** The calls that go on now, each with the way into it. Nothing when there are none. */
export function OngoingCalls() {
  const { t } = useTranslation();
  const me = useMe();
  const calls = joinable(useOngoingCalls().data ?? []);
  if (!me || calls.length === 0) return null;
  return (
    <section aria-labelledby="ongoing-calls" className="mb-8">
      <h2 id="ongoing-calls" className="mb-2 font-medium tracking-tight">
        {t("calls.ongoing")}
      </h2>
      <ul className="grid gap-2">
        {calls.map((call) => (
          <OngoingCall key={call.id} call={call} me={me} />
        ))}
      </ul>
    </section>
  );
}

function OngoingCall({ call, me }: { call: KnownCall; me: CallPerson }) {
  const { t } = useTranslation();
  const target = targetOf(call, me.userId, t("calls.unknown"));
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border p-3">
      <CallTargetAvatar target={target} />
      <div className="grid min-w-24 flex-1">
        <span className="truncate font-medium">
          <bdi>{target.title}</bdi>
        </span>
        <span className="text-xs text-muted-foreground">
          {t(call.video ? "calls.video" : "calls.voice")} ·{" "}
          {t("calls.participants", { count: call.participants.length })}
        </span>
      </div>
      {call.recorded && <RecordedBadge />}
      <CallButtons target={target} />
    </li>
  );
}
