import { useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useOwnProfile, useUser } from "@/features/authentication";
import { useStore } from "@/shared/live/external-store";
import { liveState, onLiveEvent } from "@/shared/live/live";
import type { CallPerson, KnownCall } from "../domain/call";
import { isBusy } from "../domain/call-state";
import { takeCallEvent, takeLiveState } from "./call-events";
import { keepListsFresh, useOngoingCalls } from "./call-queries";
import { ring, stopAtOnce } from "./call-actions";
import { rememberedCall } from "./remembered-call";
import { letRing } from "./ringing-sound";
import { callStore, happened, mediaStore } from "./stores";

/** The one call of this tab, or none. */
export const useCall = () => useStore(callStore);

/** Sound and pictures of the call. */
export const useCallMedia = () => useStore(mediaStore);

/** The user as somebody in a call. */
export function useMe(): CallPerson | undefined {
  const { data: user } = useUser();
  const userId = user?.id;
  const name = user?.name;
  const pictureFileId = useOwnProfile().data?.pictureFileId;
  return useMemo(
    () =>
      userId === undefined || name === undefined
        ? undefined
        : {
            userId,
            name,
            ...(pictureFileId !== undefined && { pictureFileId }),
          },
    [userId, name, pictureFileId],
  );
}

/** The server lets it ring for 45 seconds. What a lost connection kept from us ends a little later. */
const LONGEST_RINGING_MS = 50_000;

/** Listens to the server, lets it ring, and switches everything off when the user goes. Once, around all pages. */
export function useCallSession(unknownName: string): void {
  const me = useMe();
  const { data: user } = useUser();
  useLiveConnection(me, user?.activeOrganization?.id, unknownName);
  useRinging();
}

function useLiveConnection(
  me: CallPerson | undefined,
  organizationId: string | undefined,
  unknownName: string,
): void {
  const queries = useQueryClient();
  const calls = useOngoingCalls().data;
  const latest = useRef({ me, unknownName });
  const rung = useRef(new Set<string>());
  useEffect(() => {
    latest.current = { me, unknownName };
  });

  useEffect(() => {
    const stopListening = onLiveEvent((event) => {
      keepListsFresh(queries, event);
      if (event.type === "CALL_RINGING") rung.current.add(event.body.call.id);
      const { me: person, unknownName: unknown } = latest.current;
      if (person) takeCallEvent(event, person, unknown);
    });
    const stopFollowing = liveState.subscribe(() => {
      takeLiveState(liveState.get());
    });
    window.addEventListener("pagehide", stopAtOnce);
    return () => {
      stopListening();
      stopFollowing();
      window.removeEventListener("pagehide", stopAtOnce);
      // Logged out, out of the organization, or in another one now.
      stopAtOnce();
    };
  }, [queries, me?.userId, organizationId]);

  // One that rang before this page was open.
  useEffect(() => {
    const waiting = calls?.find((call) => isNews(call, rung.current));
    if (!waiting || !me || isBusy(callStore.get())) return;
    rung.current.add(waiting.id);
    ring(me, waiting, unknownName);
  }, [calls, me, unknownName]);
}

const isNews = (call: KnownCall, rung: ReadonlySet<string>): boolean =>
  call.myState === "RINGING" && !rung.has(call.id);

function useRinging(): void {
  const call = useCall();
  const phase = call?.phase;
  const callId = call?.callId;
  useEffect(() => {
    letRing(
      phase === "incoming"
        ? "ring"
        : phase === "calling"
          ? "ringback"
          : undefined,
    );
    return () => {
      letRing(undefined);
    };
  }, [phase]);
  useEffect(() => {
    if (phase !== "incoming" || callId === undefined) return;
    const timer = setTimeout(() => {
      happened({
        type: "ENDED",
        callId,
        end: { kind: "over", reason: "NO_ANSWER" },
      });
    }, LONGEST_RINGING_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [phase, callId]);
}

/** The group call that this tab was in before a reload, while it goes on without the user. */
export function useLostCall(): KnownCall | undefined {
  const call = useCall();
  const me = useMe();
  const kept = useStore(rememberedCall.store);
  const calls = useOngoingCalls().data;
  if (call || !me) return undefined;
  return calls?.find(
    ({ id, route }) =>
      route === "MEDIA_SERVER" && rememberedCall.isOf(kept, me.userId, id),
  );
}

/** The user doesn't want to go back into it. */
export function forgetLostCall(): void {
  rememberedCall.forget();
}
