import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { clock } from "../domain/clock";

/** How long the call goes on already. Screen readers find it, and aren't told every second. */
export function CallClock({ since }: { since: number }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(since);
  useEffect(() => {
    const look = () => {
      setNow(Date.now());
    };
    look();
    const timer = setInterval(look, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);
  return (
    <span
      role="timer"
      aria-label={t("calls.duration")}
      className="tabular-nums"
    >
      {clock((now - since) / 1000)}
    </span>
  );
}
