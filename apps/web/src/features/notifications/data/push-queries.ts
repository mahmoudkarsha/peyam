import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { appConfig } from "@/shared/config/app-config";
import { reportIfUnexpected } from "@/shared/errors/report-if-unexpected";
import { apiUrl, useGetPushSettings } from "@/shared/http";
import {
  followPush,
  isPushOn,
  isPushSupported,
  registerWorker,
  turnPushOff,
  turnPushOn,
} from "@/shared/push/subscription";
import { tellWorker } from "@/shared/push/worker-settings";
import type { Language } from "@newstarters/talk-ui/i18n/languages";

export { isPushSupported };

const stateKey = (userId: string) => ["push-state", userId] as const;

/** Whether this server sends notifications to browsers, and with which key. */
export const usePushSettings = () => useGetPushSettings();

/** Whether this browser gets the person's notifications. */
export function useIsPushOn(userId: string) {
  return useQuery({
    queryKey: stateKey(userId),
    queryFn: () => isPushOn(userId),
    enabled: isPushSupported(),
    networkMode: "always",
  });
}

/** The switch. Turning it on asks the browser for its permission. */
export function useSwitchPush(userId: string, publicKey: string) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (on: boolean): Promise<NotificationPermission> => {
      if (on) return turnPushOn(userId, publicKey);
      await turnPushOff();
      return Notification.permission;
    },
    onSettled: () => queries.invalidateQueries({ queryKey: stateKey(userId) }),
  });
}

/**
 * While somebody is signed in: makes the service worker, tells it the language, and keeps the subscription of this browser
 * and the server the same. The worker is only in a build, not on a developer's computer.
 */
export function useFollowPush(
  userId: string | undefined,
  language: Language,
): void {
  useEffect(() => {
    void tellWorker({
      language,
      platformName: appConfig.platformName,
      apiUrl: apiUrl(),
    }).catch(() => {});
  }, [language]);
  useEffect(() => {
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      void registerWorker().catch(() => {});
  }, []);
  useEffect(() => {
    if (userId !== undefined) void followPush(userId).catch(reportIfUnexpected);
  }, [userId]);
}
