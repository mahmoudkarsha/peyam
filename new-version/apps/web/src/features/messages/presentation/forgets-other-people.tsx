import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { Outlet } from "react-router";
import { USER_KEY, type User } from "@/features/authentication";
import { localStore } from "@/shared/live/local-store";
import { pausePush } from "@/shared/push/subscription";
import { forgetChat } from "../data/session";

/**
 * Stands around every page. At the logout, and when another person signs in, everything that this browser kept of the chat
 * is deleted. It asks for nobody itself: it follows what the pages know.
 */
export function ForgetsOtherPeople() {
  const client = useQueryClient();
  const user = useSyncExternalStore(
    (listener) => client.getQueryCache().subscribe(listener),
    () => client.getQueryData<User | null>(USER_KEY),
  );
  const userId = user === null ? null : user?.id;
  useEffect(() => {
    if (userId === null) {
      void forgetChat();
      void pausePush();
    }
    else if (userId !== undefined) void localStore.claim(userId);
  }, [userId]);
  return <Outlet />;
}
