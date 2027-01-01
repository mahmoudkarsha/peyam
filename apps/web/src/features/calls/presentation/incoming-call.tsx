import { Notice } from "@newstarters/talk-ui/components/notice";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  CircleDotIcon,
  PhoneIcon,
  PhoneOffIcon,
  VideoIcon,
} from "lucide-react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { accept, reject } from "../data/call-actions";
import { useCallSettings } from "../data/call-queries";
import type { CallState } from "../domain/call-state";
import { CallTargetAvatar } from "./call-avatar";
import { useBorrowedFocus } from "./use-borrowed-focus";
import { useRingingText } from "./use-call-texts";
import { useRingingNotice } from "./use-ringing-notice";

/**
 * A call that rings. Microphone and camera stay off until one of its buttons is pressed. It lies above everything, also above
 * an open dialog.
 */
export function IncomingCall({ call }: { call: CallState }) {
  const kind = useRingingText()(call);
  useRingingNotice(call, kind);
  const element = useBorrowedFocus<HTMLElement>({ isPolite: true });
  return createPortal(
    <section
      ref={element}
      tabIndex={-1}
      aria-labelledby="incoming-call"
      aria-keyshortcuts="F6"
      className="fixed inset-x-2 top-2 z-60 mx-auto grid max-w-md gap-3 rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="flex min-w-0 items-center gap-3">
        <CallTargetAvatar target={call.target} />
        <div className="grid min-w-0" id="incoming-call">
          <span className="truncate font-semibold tracking-tight">
            <bdi>{call.target.title}</bdi>
          </span>
          <span className="text-sm text-muted-foreground">{kind}</span>
        </div>
      </div>
      {call.recorded && <RecordedNotice />}
      <AnswerButtons isVideo={call.video} />
    </section>,
    document.body,
  );
}

/** Accepting a call below this notice agrees to it. */
function RecordedNotice() {
  const { t } = useTranslation();
  return (
    <Notice icon={CircleDotIcon} tone="danger">
      <strong className="font-medium">{t("calls.recordedTitle")}</strong>{" "}
      {t("calls.recordedText")}
    </Notice>
  );
}

function AnswerButtons({ isVideo }: { isVideo: boolean }) {
  const { t } = useTranslation();
  const mayShow = (useCallSettings().data?.videoEnabled ?? true) && isVideo;
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="destructive" className="h-11" onClick={reject}>
        <PhoneOffIcon aria-hidden data-icon="inline-start" />
        {t("calls.decline")}
      </Button>
      {mayShow && (
        <Button
          variant="outline"
          className="h-11"
          onClick={() => {
            accept(false);
          }}
        >
          {t("calls.withoutCamera")}
        </Button>
      )}
      <Button
        className="h-11"
        onClick={() => {
          accept(mayShow);
        }}
      >
        {mayShow ? (
          <VideoIcon aria-hidden data-icon="inline-start" />
        ) : (
          <PhoneIcon aria-hidden data-icon="inline-start" />
        )}
        {t("calls.accept")}
      </Button>
    </div>
  );
}
