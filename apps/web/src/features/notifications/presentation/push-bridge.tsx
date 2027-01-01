import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { useCallback, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { useUser } from "@/features/authentication";
import { useSwitchOrganization } from "@/features/shell";
import { useFollowPush } from "../data/push-queries";
import type { Target } from "../domain/notice";
import { OPEN_TARGET } from "../worker/push-events";

/** Goes where a notification leads, in the organization that it came from. */
function useOpenTarget(): (target: Target) => void {
  const { data: user } = useUser();
  const navigate = useNavigate();
  const { mutate } = useSwitchOrganization();
  return useCallback(
    ({ path, organizationId }: Target) => {
      const isOfAnother =
        organizationId !== user?.activeOrganization?.id &&
        user?.organizations.some(({ id }) => id === organizationId) === true;
      if (isOfAnother && organizationId !== undefined)
        mutate({ organizationId, to: path });
      else void navigate(path, { replace: true });
    },
    [user, navigate, mutate],
  );
}

/** The click on a notification: told by the worker to an open page, or in the address of a new one. */
export function PushBridge() {
  const { data: user } = useUser();
  const [language] = useLanguage();
  const open = useOpenTarget();
  const { pathname } = useLocation();
  const [address] = useSearchParams();
  const wanted = address.get("organization");
  useFollowPush(user?.id, language);

  useEffect(() => {
    if (wanted !== null) open({ path: pathname, organizationId: wanted });
    // Once for each address: switching changes who is signed in, which mustn't start it again.
  }, [wanted]); // oxlint-disable-line react/exhaustive-deps

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const hear = ({ data }: MessageEvent) => {
      const message = data as { type?: string; target?: Target } | undefined;
      if (message?.type === OPEN_TARGET && message.target) open(message.target);
    };
    const { serviceWorker } = navigator;
    serviceWorker.addEventListener("message", hear);
    // A message from before this listener is held until now.
    serviceWorker.startMessages?.();
    return () => {
      serviceWorker.removeEventListener("message", hear);
    };
  }, [open]);
  return null;
}
