import {
  useInfiniteQuery,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";
import {
  endCall,
  getGetOrganizationSettingsQueryKey,
  listCalls,
  listPastCalls,
  muteParticipant,
  removeParticipant,
  useGetConversation,
  useGetOrganizationSettings,
} from "@/shared/http";
import type { ServerEvent } from "@/shared/live/messages";
import type { CallTarget, KnownCall, Source } from "../domain/call";
import { pastCallOf } from "../domain/history";
import { withCall, withoutCall, withParticipants } from "../domain/ongoing";
import type { Call, Conversation } from "./types";

const ONGOING_KEY = ["calls", "ongoing"] as const;
const HISTORY_KEY = ["calls", "history"] as const;

/** The calls that go on or ring in the user's conversations. The live connection keeps the list fresh. */
export function useOngoingCalls() {
  return useQuery({
    queryKey: ONGOING_KEY,
    queryFn: async ({ signal }): Promise<KnownCall[]> =>
      (await listCalls({ limit: 100 }, { signal })).items.map(withoutOffer),
  });
}

/** Nothing but the answer needs the description of the caller, which has their addresses. */
function withoutOffer(call: Call): KnownCall {
  const { offer: _, ...known } = call;
  return known;
}

/** Keeps the lists as the server tells. */
export function keepListsFresh(queries: QueryClient, event: ServerEvent): void {
  const change = (update: (calls: readonly KnownCall[]) => KnownCall[]) => {
    queries.setQueryData<KnownCall[]>(
      ONGOING_KEY,
      (calls) => calls && update(calls),
    );
  };
  switch (event.type) {
    case "READY":
      void queries.invalidateQueries({ queryKey: ["calls"] });
      break;
    case "CALL_RINGING":
    case "CALL_STARTED": {
      const call = withoutOffer(event.body.call);
      change((calls) => withCall(calls, call));
      break;
    }
    case "CALL_PARTICIPANTS_CHANGED": {
      const { callId, participants } = event.body;
      change((calls) => withParticipants(calls, callId, participants));
      break;
    }
    case "CALL_ENDED":
      change((calls) => withoutCall(calls, event.body.callId));
      // It can go on without the user: "over for you" isn't over.
      if (event.body.reason !== "ENDED")
        void queries.invalidateQueries({ queryKey: ONGOING_KEY });
      break;
    // A call that ended, that was recorded or that somebody deleted.
    case "MESSAGE_CREATED":
    case "MESSAGE_CHANGED":
      if (event.body.message.call)
        void queries.invalidateQueries({ queryKey: HISTORY_KEY });
      break;
    case "CONVERSATION_REMOVED":
      void queries.invalidateQueries({ queryKey: HISTORY_KEY });
      break;
    case "ORGANIZATION_SETTINGS_CHANGED":
      queries.setQueryData(
        getGetOrganizationSettingsQueryKey(),
        event.body.settings,
      );
      break;
    default:
  }
}

/** What the organization allows. */
export function useCallSettings() {
  return useGetOrganizationSettings({ query: { staleTime: 60_000 } });
}

/** The conversation of the running call: it says whether the user is an admin there. */
export function useConversationOfCall(conversationId: string | undefined) {
  return useGetConversation(conversationId ?? "", {
    query: { enabled: conversationId !== undefined, staleTime: 60_000 },
  });
}

/** Switches off what somebody else sends. */
export function muteSomebody(
  callId: string,
  userId: string,
  source: Source,
): Promise<void> {
  return muteParticipant(callId, { userId, source });
}

/** Takes somebody out of the call, for five minutes. */
export function removeSomebody(callId: string, userId: string): Promise<void> {
  return removeParticipant(callId, userId);
}

/** Ends the call for everybody. */
export function endForAll(callId: string): Promise<void> {
  return endCall(callId);
}

/** The calls that are over, the newest first, page after page. */
export function useCallHistory(
  me: string,
  unknownName: string,
  onlyMissed: boolean,
) {
  return useInfiniteQuery({
    queryKey: [...HISTORY_KEY, me, onlyMissed],
    staleTime: 60_000,
    queryFn: ({ pageParam, signal }) =>
      listPastCalls(
        {
          ...(onlyMissed && { missed: true }),
          ...(pageParam !== undefined && { cursor: pageParam }),
        },
        { signal },
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor,
    select: ({ pages }) =>
      pages.flatMap(({ items }) =>
        items.map((item) => pastCallOf(item, me, unknownName)),
      ),
  });
}

/** Whom a call in this conversation goes to. */
export function targetOfConversation(
  { id, type, name, otherMember }: Conversation,
  unknownName: string,
): CallTarget {
  return {
    conversationId: id,
    title: name ?? otherMember?.name ?? unknownName,
    isGroup: type !== "DIRECT",
    ...(otherMember && { other: otherMember }),
  };
}
