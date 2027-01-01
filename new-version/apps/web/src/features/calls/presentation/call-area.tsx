import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { toast } from "sonner";
import { useLiveEvent } from "../data/use-live-event";
import { useCall, useCallMedia, useCallSession } from "../data/use-call";
import { isRunning, type CallState } from "../domain/call-state";
import { CallNews } from "./call-news";
import { CallScreen } from "./call-screen";
import { CallWindow } from "./call-window";
import { EndedCall } from "./ended-call";
import { IncomingCall } from "./incoming-call";
import { LostCall } from "./lost-call";
import { RecordedQuestion } from "./recorded-question";

/**
 * Stands around all pages of an organization, so that a call rings everywhere and goes on while the user moves from page to
 * page. When it goes, the call is over and every device is off.
 */
export function CallArea() {
  const { t } = useTranslation();
  useCallSession(t("calls.unknown"));
  useLiveEvent(({ type }) => {
    // Only owners get it.
    if (type === "RECORDING_FAILED") toast.error(t("calls.recordingFailed"));
  });
  const call = useCall();
  const [isSmall, setSmall] = useState(false);
  const isOn = isRunning(call);
  // The next call begins large again.
  if (!isOn && isSmall) setSmall(false);
  const isLarge = isOn && !isSmall;
  return (
    <>
      {/* Behind the large call, nothing can be reached with the keyboard or a screen reader. */}
      <div className="contents" inert={isLarge}>
        <Outlet />
      </div>
      <CallNews call={call} />
      {call ? (
        <CallView call={call} isSmall={isSmall} onSize={setSmall} />
      ) : (
        <LostCall />
      )}
    </>
  );
}

function CallView({
  call,
  isSmall,
  onSize,
}: {
  call: CallState;
  isSmall: boolean;
  onSize: (isSmall: boolean) => void;
}) {
  const media = useCallMedia();
  if (call.phase === "asking") return <RecordedQuestion call={call} />;
  if (call.phase === "incoming") return <IncomingCall call={call} />;
  if (call.phase === "ended") return <EndedCall call={call} />;
  return isSmall ? (
    <CallWindow
      call={call}
      media={media}
      onEnlarge={() => {
        onSize(false);
      }}
    />
  ) : (
    <CallScreen
      call={call}
      media={media}
      onMinimize={() => {
        onSize(true);
      }}
    />
  );
}
